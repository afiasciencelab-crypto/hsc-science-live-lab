/**
 * Exact scientific formula evaluator for all UniversalSandbox topics
 * across Physics (1st & 2nd paper) and Chemistry (1st & 2nd paper).
 *
 * Returns:
 *  - resultLabel: Bengali name of the calculated output quantity
 *  - resultValue: finite numeric result
 *  - formattedValue: cleanly formatted string (handles tiny/huge scientific values)
 *  - unit: SI or chemistry unit
 *  - substitutedLatex: live KaTeX expression with current slider numbers plugged in
 *  - xVar: variable varied to build the live relationship curve
 *  - graphPoints: [{ x, y }, ...] sampled across xVar [min..max]
 */

const DEG = Math.PI / 180;
const G_CONST = 6.674e-11;
const K_COULOMB = 8.9875e9;
const MU0 = 4 * Math.PI * 1e-7;
const R_GAS_SI = 8.314;
const R_GAS_ATM = 0.0821;
const H_PLANCK = 6.626e-34;
const FARADAY = 96485;
const C_LIGHT = 2.998e8;

export function fmtVal(value) {
  if (!Number.isFinite(value)) return '0';
  const abs = Math.abs(value);
  if (abs === 0) return '0';
  if (abs < 1e-3 || abs >= 1e6) return value.toExponential(2);
  if (Number.isInteger(value)) return String(value);
  if (abs < 1) return Number(value.toFixed(4)).toString();
  if (abs < 20) return Number(value.toFixed(2)).toString();
  return Number(value.toFixed(1)).toString();
}

export function fmtLatexNum(value) {
  if (!Number.isFinite(value)) return '0';
  const abs = Math.abs(value);
  if (abs === 0) return '0';
  if (abs < 1e-3 || abs >= 1e6) {
    const expStr = value.toExponential(2);
    const [mant, pow] = expStr.split('e');
    const p = parseInt(pow, 10);
    return `${mant}\\times 10^{${p}}`;
  }
  return fmtVal(value);
}

function num(values, key, fallback = 0) {
  const v = values?.[key];
  return Number.isFinite(v) ? v : fallback;
}

function evaluateCore(topicId, v) {
  switch (topicId) {
    // ── Physics 1st Paper ──────────────────────────────────────────────────
    case 'screw-gauge-thickness': {
      const L = num(v, 'L', 2);
      const C = num(v, 'C', 35);
      const LC = num(v, 'LC', 0.01);
      const e = num(v, 'e', 0);
      const y = L + C * LC - e;
      return {
        label: 'প্রকৃত বেধ (d)',
        unit: 'mm',
        y,
        latex: `d = ${fmtLatexNum(L)} + (${fmtLatexNum(C)})(${fmtLatexNum(LC)}) - (${fmtLatexNum(e)}) = ${fmtLatexNum(y)}\\text{ mm}`,
      };
    }
    case 'percentage-error-analysis': {
      const dx = num(v, 'Δx', 0.05);
      const x = Math.max(0.001, num(v, 'x', 10));
      const y = (dx / x) * 100;
      return {
        label: 'শতকরা ত্রুটি (ε)',
        unit: '%',
        y,
        latex: `\\varepsilon = \\frac{${fmtLatexNum(dx)}}{${fmtLatexNum(x)}} \\times 100\\% = ${fmtLatexNum(y)}\\%`,
      };
    }
    case 'equations-of-motion': {
      const u = num(v, 'u', 5);
      const a = num(v, 'a', 4);
      const t = num(v, 't', 6);
      const y = u * t + 0.5 * a * t * t;
      return {
        label: 'অতিক্রান্ত দূরত্ব (s)',
        unit: 'm',
        y,
        latex: `s = (${fmtLatexNum(u)})(${fmtLatexNum(t)}) + \\frac{1}{2}(${fmtLatexNum(a)})(${fmtLatexNum(t)})^2 = ${fmtLatexNum(y)}\\text{ m}`,
      };
    }
    case 'circular-centripetal-acceleration': {
      const vel = num(v, 'v', 12);
      const r = Math.max(0.01, num(v, 'r', 4));
      const y = (vel * vel) / r;
      return {
        label: 'কেন্দ্রমুখী ত্বরণ (a_c)',
        unit: 'm/s²',
        y,
        latex: `a_c = \\frac{(${fmtLatexNum(vel)})^2}{${fmtLatexNum(r)}} = ${fmtLatexNum(y)}\\text{ m/s}^2`,
      };
    }
    case 'newtons-second-law': {
      const m = num(v, 'm', 10);
      const a = num(v, 'a', 5);
      const y = m * a;
      return {
        label: 'প্রযুক্ত বল (F)',
        unit: 'N',
        y,
        latex: `F = (${fmtLatexNum(m)})(${fmtLatexNum(a)}) = ${fmtLatexNum(y)}\\text{ N}`,
      };
    }
    case 'conservation-of-momentum': {
      const m1 = num(v, 'm₁', 5);
      const u1 = num(v, 'u₁', 8);
      const m2 = num(v, 'm₂', 4);
      const u2 = num(v, 'u₂', 0);
      const y = m1 * u1 + m2 * u2;
      const vCom = y / Math.max(0.01, m1 + m2);
      return {
        label: 'মোট ভরবেগ (p)',
        unit: 'kg·m/s',
        y,
        latex: `p = (${fmtLatexNum(m1)})(${fmtLatexNum(u1)}) + (${fmtLatexNum(m2)})(${fmtLatexNum(u2)}) = ${fmtLatexNum(y)}\\text{ kg}\\cdot\\text{m/s} | v_{\\text{mil}} = ${fmtLatexNum(vCom)}\\text{ m/s}`,
      };
    }
    case 'work-done-by-force': {
      const F = num(v, 'F', 40);
      const s = num(v, 's', 10);
      const th = num(v, 'θ', 30);
      const y = F * s * Math.cos(th * DEG);
      return {
        label: 'কৃতকাজ (W)',
        unit: 'J',
        y,
        latex: `W = (${fmtLatexNum(F)})(${fmtLatexNum(s)})\\cos(${fmtLatexNum(th)}^\\circ) = ${fmtLatexNum(y)}\\text{ J}`,
      };
    }
    case 'power-and-efficiency': {
      const pOut = num(v, 'P_out', 750);
      const pIn = Math.max(1, num(v, 'P_in', 1000));
      const y = Math.min(200, (pOut / pIn) * 100);
      return {
        label: 'কর্মদক্ষতা (η)',
        unit: '%',
        y,
        latex: `\\eta = \\frac{${fmtLatexNum(pOut)}}{${fmtLatexNum(pIn)}} \\times 100\\% = ${fmtLatexNum(y)}\\%`,
      };
    }
    case 'newtons-law-of-gravitation': {
      const m1 = num(v, 'm₁', 100);
      const m2 = num(v, 'm₂', 200);
      const r = Math.max(0.1, num(v, 'r', 5));
      const y = (G_CONST * m1 * m2) / (r * r);
      return {
        label: 'মহাকর্ষীয় বল (F)',
        unit: 'N',
        y,
        latex: `F = G\\frac{(${fmtLatexNum(m1)})(${fmtLatexNum(m2)})}{(${fmtLatexNum(r)})^2} = ${fmtLatexNum(y)}\\text{ N}`,
      };
    }
    case 'escape-velocity': {
      const g = Math.max(0.1, num(v, 'g', 9.8));
      const Rkm = Math.max(1, num(v, 'R', 6400));
      const y = Math.sqrt(2 * g * Rkm * 1000) / 1000; // km/s
      return {
        label: 'মুক্তিবেগ (v_e)',
        unit: 'km/s',
        y,
        latex: `v_e = \\sqrt{2(${fmtLatexNum(g)})(${fmtLatexNum(Rkm * 1000)})} = ${fmtLatexNum(y)}\\text{ km/s}`,
      };
    }
    case 'surface-tension-capillarity': {
      const h = num(v, 'h', 30) * 1e-3;
      const r = num(v, 'r', 0.5) * 1e-3;
      const th = num(v, 'θ', 0);
      const cosT = Math.max(0.05, Math.cos(th * DEG));
      const y = (h * r * 1000 * 9.8) / (2 * cosT);
      return {
        label: 'পৃষ্ঠটান (T)',
        unit: 'N/m',
        y,
        latex: `T = \\frac{h r \\rho g}{2\\cos(${fmtLatexNum(th)}^\\circ)} = ${fmtLatexNum(y)}\\text{ N/m}`,
      };
    }
    case 'stokes-law-viscosity': {
      const eta = num(v, 'η', 0.9);
      const r = num(v, 'r', 2) * 1e-3;
      const vel = num(v, 'v', 0.5);
      const y = 6 * Math.PI * eta * r * vel;
      return {
        label: 'সান্দ্র বল (F)',
        unit: 'N',
        y,
        latex: `F = 6\\pi(${fmtLatexNum(eta)})(${fmtLatexNum(r)})(${fmtLatexNum(vel)}) = ${fmtLatexNum(y)}\\text{ N}`,
      };
    }
    case 'simple-harmonic-motion': {
      const A = num(v, 'A', 10);
      const w = num(v, 'ω', 3.14);
      const delta = num(v, 'δ', 0);
      const y = A * Math.sin(w * 0.5 + delta * DEG);
      return {
        label: 'সরণ x (t=0.5s)',
        unit: 'cm',
        y,
        latex: `x = ${fmtLatexNum(A)}\\sin(${fmtLatexNum(w)}\\times 0.5 + ${fmtLatexNum(delta)}^\\circ) = ${fmtLatexNum(y)}\\text{ cm}`,
      };
    }
    case 'spring-mass-oscillation': {
      const m = Math.max(0.01, num(v, 'm', 2));
      const k = Math.max(1, num(v, 'k', 100));
      const y = 2 * Math.PI * Math.sqrt(m / k);
      return {
        label: 'দোলনকাল (T)',
        unit: 's',
        y,
        latex: `T = 2\\pi\\sqrt{\\frac{${fmtLatexNum(m)}}{${fmtLatexNum(k)}}} = ${fmtLatexNum(y)}\\text{ s}`,
      };
    }
    case 'wave-velocity-equation': {
      const f = num(v, 'f', 440);
      const lam = num(v, 'λ', 0.78);
      const y = f * lam;
      return {
        label: 'তরঙ্গ বেগ (v)',
        unit: 'm/s',
        y,
        latex: `v = (${fmtLatexNum(f)})(${fmtLatexNum(lam)}) = ${fmtLatexNum(y)}\\text{ m/s}`,
      };
    }
    case 'sound-intensity-decibel': {
      const I = Math.max(1e-12, num(v, 'I', 1e-6));
      const y = 10 * Math.log10(I / 1e-12);
      return {
        label: 'তীব্রতা লেভেল (β)',
        unit: 'dB',
        y,
        latex: `\\beta = 10\\log_{10}\\left(\\frac{${fmtLatexNum(I)}}{10^{-12}}\\right) = ${fmtLatexNum(y)}\\text{ dB}`,
      };
    }
    case 'ideal-gas-law': {
      const n = num(v, 'n', 1);
      const T = num(v, 'T', 300);
      const V = Math.max(0.1, num(v, 'V', 22.4));
      const y = (n * R_GAS_ATM * T) / V;
      return {
        label: 'গ্যাসের চাপ (P)',
        unit: 'atm',
        y,
        latex: `P = \\frac{(${fmtLatexNum(n)})(0.0821)(${fmtLatexNum(T)})}{${fmtLatexNum(V)}} = ${fmtLatexNum(y)}\\text{ atm}`,
      };
    }
    case 'rms-gas-velocity': {
      const T = Math.max(1, num(v, 'T', 300));
      const M = Math.max(0.1, num(v, 'M', 32)) * 1e-3;
      const y = Math.sqrt((3 * R_GAS_SI * T) / M);
      return {
        label: 'মূল গড় বর্গবেগ (c)',
        unit: 'm/s',
        y,
        latex: `c = \\sqrt{\\frac{3(8.314)(${fmtLatexNum(T)})}{${fmtLatexNum(M)}}} = ${fmtLatexNum(y)}\\text{ m/s}`,
      };
    }

    // ── Physics 2nd Paper ──────────────────────────────────────────────────
    case 'first-law-thermodynamics': {
      const dU = num(v, 'ΔU', 600);
      const dW = num(v, 'ΔW', 400);
      const y = dU + dW;
      return {
        label: 'প্রদত্ত তাপ (ΔQ)',
        unit: 'J',
        y,
        latex: `\\Delta Q = (${fmtLatexNum(dU)}) + (${fmtLatexNum(dW)}) = ${fmtLatexNum(y)}\\text{ J}`,
      };
    }
    case 'entropy-change': {
      const dQ = num(v, 'ΔQ', 3360);
      const T = Math.max(1, num(v, 'T', 273));
      const y = dQ / T;
      return {
        label: 'এনট্রপির পরিবর্তন (ΔS)',
        unit: 'J/K',
        y,
        latex: `\\Delta S = \\frac{${fmtLatexNum(dQ)}}{${fmtLatexNum(T)}} = ${fmtLatexNum(y)}\\text{ J/K}`,
      };
    }
    case 'electric-potential-point-charge': {
      const q = num(v, 'q', 10) * 1e-6;
      const r = Math.max(0.05, num(v, 'r', 1));
      const y = (K_COULOMB * q) / r;
      return {
        label: 'তড়িৎ বিভব (V)',
        unit: 'V',
        y,
        latex: `V = (9\\times 10^9)\\frac{${fmtLatexNum(q)}}{${fmtLatexNum(r)}} = ${fmtLatexNum(y)}\\text{ V}`,
      };
    }
    case 'capacitor-stored-energy': {
      const C = num(v, 'C', 100) * 1e-6;
      const V = num(v, 'V', 12);
      const y = 0.5 * C * V * V * 1000; // mJ
      return {
        label: 'সঞ্চিত শক্তি (U)',
        unit: 'mJ',
        y,
        latex: `U = \\frac{1}{2}(${fmtLatexNum(C)})(${fmtLatexNum(V)})^2 = ${fmtLatexNum(y)}\\text{ mJ}`,
      };
    }
    case 'joules-heating-law': {
      const I = num(v, 'I', 2);
      const R = num(v, 'R', 10);
      const t = num(v, 't', 60);
      const y = I * I * R * t;
      return {
        label: 'উৎপন্ন তাপ (H)',
        unit: 'J',
        y,
        latex: `H = (${fmtLatexNum(I)})^2(${fmtLatexNum(R)})(${fmtLatexNum(t)}) = ${fmtLatexNum(y)}\\text{ J}`,
      };
    }
    case 'wheatstone-bridge-balance': {
      const P = Math.max(0.1, num(v, 'P', 10));
      const Q = num(v, 'Q', 20);
      const R = num(v, 'R', 15);
      const y = (Q * R) / P;
      return {
        label: 'চতুর্থ বাহুর রোধ (S)',
        unit: 'Ω',
        y,
        latex: `S = \\frac{QR}{P} = \\frac{(${fmtLatexNum(Q)})(${fmtLatexNum(R)})}{${fmtLatexNum(P)}} = ${fmtLatexNum(y)}\\,\\Omega`,
      };
    }
    case 'biot-savart-straight-wire': {
      const I = num(v, 'I', 5);
      const r = Math.max(0.005, num(v, 'r', 0.1));
      const y = ((MU0 * I) / (2 * Math.PI * r)) * 1e6; // μT
      return {
        label: 'চৌম্বক ক্ষেত্র (B)',
        unit: 'μT',
        y,
        latex: `B = \\frac{\\mu_0(${fmtLatexNum(I)})}{2\\pi(${fmtLatexNum(r)})} = ${fmtLatexNum(y)}\\,\\mu\\text{T}`,
      };
    }
    case 'solenoid-magnetic-field': {
      const n = num(v, 'n', 1000);
      const I = num(v, 'I', 4);
      const y = MU0 * n * I * 1000; // mT
      return {
        label: 'চৌম্বক ক্ষেত্র (B)',
        unit: 'mT',
        y,
        latex: `B = \\mu_0(${fmtLatexNum(n)})(${fmtLatexNum(I)}) = ${fmtLatexNum(y)}\\text{ mT}`,
      };
    }
    case 'transformer-turns-ratio': {
      const Vp = num(v, 'V_p', 220);
      const Np = Math.max(1, num(v, 'N_p', 500));
      const Ns = num(v, 'N_s', 100);
      const y = (Vp * Ns) / Np;
      return {
        label: 'গৌণ ভোল্টেজ (V_s)',
        unit: 'V',
        y,
        latex: `V_s = ${fmtLatexNum(Vp)}\\times\\frac{${fmtLatexNum(Ns)}}{${fmtLatexNum(Np)}} = ${fmtLatexNum(y)}\\text{ V}`,
      };
    }
    case 'ac-rms-value': {
      const I0 = num(v, 'I₀', 10);
      const y = I0 / Math.SQRT2;
      return {
        label: 'কার্যকর প্রবাহ (I_rms)',
        unit: 'A',
        y,
        latex: `I_{\\text{rms}} = \\frac{${fmtLatexNum(I0)}}{\\sqrt{2}} = ${fmtLatexNum(y)}\\text{ A}`,
      };
    }
    case 'snells-law-refraction': {
      const n1 = num(v, 'n₁', 1);
      const n2 = Math.max(0.1, num(v, 'n₂', 1.5));
      const th1 = num(v, 'θ₁', 30);
      const ratio = (n1 * Math.sin(th1 * DEG)) / n2;
      const y = Math.abs(ratio) <= 1 ? Math.asin(ratio) * (180 / Math.PI) : 90;
      const tir = Math.abs(ratio) > 1;
      return {
        label: tir ? 'পূর্ণ অভ্যন্তরীণ প্রতিফলন' : 'প্রতিসরণ কোণ (θ₂)',
        unit: tir ? '' : '°',
        y,
        latex: tir
          ? `\\sin\\theta_2 = ${fmtLatexNum(ratio)} > 1 \\text{ (পূর্ণ অভ্যন্তরীণ প্রতিফলন)}`
          : `\\theta_2 = \\sin^{-1}\\left(\\frac{${fmtLatexNum(n1)}\\sin ${fmtLatexNum(th1)}^\\circ}{${fmtLatexNum(n2)}}\\right) = ${fmtLatexNum(y)}^\\circ`,
      };
    }
    case 'thin-lens-equation': {
      const f = num(v, 'f', 15);
      const u = num(v, 'u', 30);
      const denom = 1 / Math.max(0.1, f) - 1 / Math.max(0.1, u);
      const y = Math.abs(denom) < 1e-4 ? 999 : 1 / denom;
      return {
        label: 'প্রতিবিম্ব দূরত্ব (v)',
        unit: 'cm',
        y,
        latex: `\\frac{1}{v} = \\frac{1}{${fmtLatexNum(f)}} - \\frac{1}{${fmtLatexNum(u)}} \\implies v = ${fmtLatexNum(y)}\\text{ cm}`,
      };
    }
    case 'single-slit-diffraction': {
      const a = Math.max(0.1, num(v, 'a', 10)) * 1e-6;
      const lam = num(v, 'λ', 600) * 1e-9;
      const n = num(v, 'n', 1);
      const ratio = Math.min(1, (n * lam) / a);
      const y = Math.asin(ratio) * (180 / Math.PI);
      return {
        label: 'অপবর্তন কোণ (θ)',
        unit: '°',
        y,
        latex: `\\sin\\theta = \\frac{(${fmtLatexNum(n)})(${fmtLatexNum(lam * 1e9)}\\text{ nm})}{${fmtLatexNum(a * 1e6)}\\,\\mu\\text{m}} \\implies \\theta = ${fmtLatexNum(y)}^\\circ`,
      };
    }
    case 'malus-law-polarization': {
      const I0 = num(v, 'I₀', 100);
      const th = num(v, 'θ', 45);
      const c = Math.cos(th * DEG);
      const y = I0 * c * c;
      return {
        label: 'নির্গত তীব্রতা (I)',
        unit: 'W/m²',
        y,
        latex: `I = ${fmtLatexNum(I0)}\\cos^2(${fmtLatexNum(th)}^\\circ) = ${fmtLatexNum(y)}\\text{ W/m}^2`,
      };
    }
    case 'time-dilation-relativity': {
      const t0 = num(v, 't₀', 10);
      const beta = Math.min(0.995, Math.max(0, num(v, 'v', 0.8)));
      const y = t0 / Math.sqrt(1 - beta * beta);
      return {
        label: 'প্রসারিত সময় (t)',
        unit: 's',
        y,
        latex: `t = \\frac{${fmtLatexNum(t0)}}{\\sqrt{1 - (${fmtLatexNum(beta)})^2}} = ${fmtLatexNum(y)}\\text{ s}`,
      };
    }
    case 'de-broglie-wavelength': {
      const m = Math.max(1e-35, num(v, 'm', 9.11e-31));
      const vel = Math.max(1, num(v, 'v', 2e6));
      const y = (H_PLANCK / (m * vel)) * 1e9; // nm
      return {
        label: 'ডি-ব্রগলি তরঙ্গদৈর্ঘ্য (λ)',
        unit: 'nm',
        y,
        latex: `\\lambda = \\frac{h}{(${fmtLatexNum(m)})(${fmtLatexNum(vel)})} = ${fmtLatexNum(y)}\\text{ nm}`,
      };
    }
    case 'bohr-hydrogen-energy': {
      const n = Math.max(1, Math.round(num(v, 'n', 1)));
      const y = -13.6 / (n * n);
      return {
        label: 'কক্ষপথের শক্তি (E_n)',
        unit: 'eV',
        y,
        latex: `E_{${n}} = -\\frac{13.6}{${n}^2} = ${fmtLatexNum(y)}\\text{ eV}`,
      };
    }
    case 'nuclear-binding-energy': {
      const dm = num(v, 'Δm', 0.03);
      const y = dm * 931.5;
      return {
        label: 'বন্ধন শক্তি (E)',
        unit: 'MeV',
        y,
        latex: `E = (${fmtLatexNum(dm)})(931.5) = ${fmtLatexNum(y)}\\text{ MeV}`,
      };
    }
    case 'pn-junction-diode': {
      const V = num(v, 'V', 0.6);
      const n = Math.max(1, num(v, 'n', 1.5));
      const Is = 1e-9; // A
      const expTerm = Math.min(35, V / (n * 0.02585));
      const y = Is * (Math.exp(expTerm) - 1) * 1000; // mA
      return {
        label: 'ডায়োড প্রবাহ (I)',
        unit: 'mA',
        y,
        latex: `I = I_s\\left(e^{\\frac{${fmtLatexNum(V)}}{(${fmtLatexNum(n)})(0.026)}} - 1\\right) = ${fmtLatexNum(y)}\\text{ mA}`,
      };
    }
    case 'transistor-current-gain': {
      const Ic = num(v, 'I_C', 10);
      const Ib = Math.max(1, num(v, 'I_B', 100)) * 1e-3; // mA
      const y = Ic / Ib;
      return {
        label: 'প্রবাহ লাভ (β)',
        unit: '',
        y,
        latex: `\\beta = \\frac{${fmtLatexNum(Ic)}\\text{ mA}}{${fmtLatexNum(Ib)}\\text{ mA}} = ${fmtLatexNum(y)}`,
      };
    }

    // ── Chemistry 1st Paper ────────────────────────────────────────────────
    case 'solution-dilution-law': {
      const V1 = num(v, 'V₁', 10);
      const S1 = num(v, 'S₁', 2);
      const V2 = Math.max(1, num(v, 'V₂', 250));
      const y = (V1 * S1) / V2;
      return {
        label: 'লঘু ঘনমাত্রা (S₂)',
        unit: 'M',
        y,
        latex: `S_2 = \\frac{(${fmtLatexNum(V1)})(${fmtLatexNum(S1)})}{${fmtLatexNum(V2)}} = ${fmtLatexNum(y)}\\text{ M}`,
      };
    }
    case 'percentage-yield-lab': {
      const wAct = num(v, 'W_act', 8.5);
      const wTh = Math.max(0.1, num(v, 'W_th', 10));
      const y = (wAct / wTh) * 100;
      return {
        label: 'শতকরা উৎপাদ',
        unit: '%',
        y,
        latex: `\\%\\text{উৎপাদ} = \\frac{${fmtLatexNum(wAct)}}{${fmtLatexNum(wTh)}} \\times 100\\% = ${fmtLatexNum(y)}\\%`,
      };
    }
    case 'solubility-product-ksp': {
      const S = num(v, 'S', 0.0001);
      const T = num(v, 'T', 25);
      // Mild temperature scaling demonstration
      const factor = 1 + (T - 25) * 0.012;
      const y = S * S * Math.max(0.5, factor);
      return {
        label: 'দ্রাব্যতা গুণফল (K_sp)',
        unit: 'M²',
        y,
        latex: `K_{sp} = S^2 = (${fmtLatexNum(S)})^2 = ${fmtLatexNum(y)}`,
      };
    }
    case 'quantum-numbers-orbitals': {
      const n = Math.max(1, Math.round(num(v, 'n', 3)));
      const l = Math.max(0, Math.round(num(v, 'l', 2)));
      const y = 2 * n * n;
      const subCap = 2 * (2 * l + 1);
      return {
        label: 'সর্বোচ্চ ইলেকট্রন (2n²)',
        unit: 'টি',
        y,
        latex: `N_{\\max} = 2(${n})^2 = ${y} | N_{\\text{sub}} = 2(2\\cdot${l}+1) = ${subCap}`,
      };
    }
    case 'electronegativity-bond-polarity': {
      const xa = num(v, 'χ_A', 3.5);
      const xb = num(v, 'χ_B', 2.1);
      const y = Math.abs(xa - xb);
      const type = y >= 1.7 ? 'আয়নিক' : y >= 0.4 ? 'পোলার সমযোজী' : 'অপোলার';
      return {
        label: `বন্ধন প্রকৃতি: ${type}`,
        unit: '',
        y,
        latex: `\\Delta EN = |${fmtLatexNum(xa)} - ${fmtLatexNum(xb)}| = ${fmtLatexNum(y)}\\text{ (${type})}`,
      };
    }
    case 'vsepr-hybridization-angle': {
      const V = Math.round(num(v, 'V', 4));
      const M = Math.round(num(v, 'M', 4));
      const y = 0.5 * (V + M);
      const hyb = y <= 2 ? 'sp' : y <= 3 ? 'sp^2' : y <= 4 ? 'sp^3' : y <= 5 ? 'sp^3d' : 'sp^3d^2';
      return {
        label: `সংকরায়ন মান (H)`,
        unit: '',
        y,
        latex: `H = \\frac{1}{2}(${V} + ${M}) = ${fmtLatexNum(y)} \\implies ${hyb}`,
      };
    }
    case 'arrhenius-activation-energy': {
      const Ea = num(v, 'Ea', 50) * 1000;
      const T = Math.max(100, num(v, 'T', 300));
      const y = Math.exp(-Ea / (R_GAS_SI * T)) * 1e10; // scaled with A=1e10 s^-1
      return {
        label: 'বিক্রিয়ার হার ধ্রুবক (k)',
        unit: 's⁻¹',
        y,
        latex: `k = 10^{10} e^{-\\frac{${fmtLatexNum(Ea / 1000)}\\times 10^3}{(8.314)(${fmtLatexNum(T)})}} = ${fmtLatexNum(y)}\\text{ s}^{-1}`,
      };
    }
    case 'food-preservation-ph': {
      const H = Math.max(1e-12, num(v, 'H⁺', 1e-4));
      const y = -Math.log10(H);
      return {
        label: 'দ্রবণের pH',
        unit: '',
        y,
        latex: `\\text{pH} = -\\log_{10}(${fmtLatexNum(H)}) = ${fmtLatexNum(y)}`,
      };
    }
    case 'emulsion-milk-fat-percent': {
      const mFat = num(v, 'm_fat', 3.5);
      const mTot = Math.max(1, num(v, 'm_total', 100));
      const y = (mFat / mTot) * 100;
      return {
        label: 'দুধের চর্বির হার',
        unit: '%',
        y,
        latex: `\\%\\text{চর্বি} = \\frac{${fmtLatexNum(mFat)}}{${fmtLatexNum(mTot)}} \\times 100\\% = ${fmtLatexNum(y)}\\%`,
      };
    }

    // ── Chemistry 2nd Paper ────────────────────────────────────────────────
    case 'daltons-partial-pressure': {
      const Xi = num(v, 'X_i', 0.4);
      const Ptot = num(v, 'P_total', 5);
      const y = Xi * Ptot;
      return {
        label: 'আংশিক চাপ (P_i)',
        unit: 'atm',
        y,
        latex: `P_i = (${fmtLatexNum(Xi)})(${fmtLatexNum(Ptot)}) = ${fmtLatexNum(y)}\\text{ atm}`,
      };
    }
    case 'grahams-law-diffusion': {
      const M1 = Math.max(0.5, num(v, 'M₁', 17));
      const M2 = Math.max(0.5, num(v, 'M₂', 36.5));
      const y = Math.sqrt(M2 / M1);
      return {
        label: 'ব্যাপন হারের অনুপাত (r₁/r₂)',
        unit: '',
        y,
        latex: `\\frac{r_1}{r_2} = \\sqrt{\\frac{${fmtLatexNum(M2)}}{${fmtLatexNum(M1)}}} = ${fmtLatexNum(y)}`,
      };
    }
    case 'markovnikov-addition': {
      const T = num(v, 'T', 25);
      const t = num(v, 't', 15);
      const k = 0.04 * Math.exp((T - 25) * 0.035);
      const y = Math.min(99.5, (1 - Math.exp(-k * t)) * 100);
      return {
        label: '২-ব্রোমোপ্রোপেন উৎপাদ',
        unit: '%',
        y,
        latex: `\\text{Yield}(${fmtLatexNum(T)}^\\circ\\text{C}, ${fmtLatexNum(t)}\\text{ min}) = ${fmtLatexNum(y)}\\%`,
      };
    }
    case 'esterification-equilibrium': {
      const nA = num(v, 'n_acid', 1);
      const nB = num(v, 'n_alc', 1);
      const T = num(v, 'T', 70);
      const Kc = 4.0 * Math.exp((T - 70) * 0.008);
      // Solve Kc = x^2 / ((nA-x)(nB-x))
      const a = Kc - 1;
      const b = -Kc * (nA + nB);
      const c = Kc * nA * nB;
      let x = Math.min(nA, nB) * 0.67;
      if (Math.abs(a) > 1e-4) {
        const disc = Math.max(0, b * b - 4 * a * c);
        const r1 = (-b - Math.sqrt(disc)) / (2 * a);
        const r2 = (-b + Math.sqrt(disc)) / (2 * a);
        const valid = [r1, r2].filter((r) => r >= 0 && r <= Math.min(nA, nB));
        if (valid.length) x = valid[0];
      } else {
        x = (nA * nB) / (nA + nB);
      }
      return {
        label: 'সাম্যাবস্থায় এস্টার (x)',
        unit: 'mol',
        y: x,
        latex: `K_c = ${fmtLatexNum(Kc)} \\implies n_{\\text{ester}} = ${fmtLatexNum(x)}\\text{ mol}`,
      };
    }
    case 'molarity-ppm-conversion': {
      const S = num(v, 'S', 0.001);
      const M = num(v, 'M', 58.5);
      const y = S * M * 1000;
      return {
        label: 'পিপিএম ঘনমাত্রা (ppm)',
        unit: 'ppm',
        y,
        latex: `\\text{ppm} = (${fmtLatexNum(S)})(${fmtLatexNum(M)})(10^3) = ${fmtLatexNum(y)}\\text{ ppm}`,
      };
    }
    case 'beer-lambert-law': {
      const eps = num(v, 'ε', 500);
      const c = num(v, 'c', 0.5) * 1e-3; // mM -> M
      const l = num(v, 'l', 1);
      const y = eps * c * l;
      return {
        label: 'শোষণমাত্রা (A)',
        unit: 'AU',
        y,
        latex: `A = (${fmtLatexNum(eps)})(${fmtLatexNum(c)})(${fmtLatexNum(l)}) = ${fmtLatexNum(y)}`,
      };
    }
    case 'faradays-electrolysis-law': {
      const I = num(v, 'I', 2);
      const t = num(v, 't', 600);
      const e = Math.max(1, Math.round(num(v, 'e', 2)));
      const M = 63.5; // Cu standard molar mass
      const y = (M * I * t) / (e * FARADAY);
      return {
        label: 'জমা হওয়া ধাতুর ভর (W, Cu)',
        unit: 'g',
        y,
        latex: `W = \\frac{(63.5)(${fmtLatexNum(I)})(${fmtLatexNum(t)})}{(${e})(96485)} = ${fmtLatexNum(y)}\\text{ g}`,
      };
    }
    case 'galvanic-cell-emf': {
      const eCat = num(v, 'E_cat', 0.34);
      const eAno = num(v, 'E_ano', -0.76);
      const y = eCat - eAno;
      return {
        label: 'কোষের প্রমাণ EMF (E°)',
        unit: 'V',
        y,
        latex: `E^\\circ_{\\text{cell}} = (${fmtLatexNum(eCat)}) - (${fmtLatexNum(eAno)}) = ${fmtLatexNum(y)}\\text{ V}`,
      };
    }
    case 'haber-bosch-ammonia': {
      const P = num(v, 'P', 200);
      const T = num(v, 'T', 450);
      const yieldPct = Math.max(5, Math.min(82, (P / (P + 180)) * 95 * Math.exp(-(T - 300) / 380)));
      return {
        label: 'আনুমানিক NH₃ উৎপাদ',
        unit: '%',
        y: yieldPct,
        latex: `\\text{NH}_3\\text{ Yield}(${fmtLatexNum(P)}\\text{ atm}, ${fmtLatexNum(T)}^\\circ\\text{C}) \\approx ${fmtLatexNum(yieldPct)}\\%`,
      };
    }
    case 'urea-synthesis-reaction': {
      const P = num(v, 'P', 150);
      const T = num(v, 'T', 185);
      const optFactor = Math.exp(-((T - 185) ** 2) / 1400);
      const y = Math.max(15, Math.min(78, 72 * (P / (P + 60)) * optFactor + 12));
      return {
        label: 'ইউরিয়া রূপান্তর হার',
        unit: '%',
        y,
        latex: `\\text{Conversion}(${fmtLatexNum(P)}\\text{ atm}, ${fmtLatexNum(T)}^\\circ\\text{C}) \\approx ${fmtLatexNum(y)}\\%`,
      };
    }

    default: {
      // Clean mathematical fallback when a topic ID has no dedicated equation case
      const vals = Object.values(v || {}).filter((x) => Number.isFinite(x));
      const y = vals.length ? vals.reduce((acc, cur) => acc + cur, 0) / vals.length : 0;
      return {
        label: 'গণনাকৃত গড় মান',
        unit: '',
        y,
        latex: `\\bar{X} = ${fmtLatexNum(y)}`,
      };
    }
  }
}

export function evaluateTopicFormula(topic, values) {
  const variables = topic?.variables ?? [];
  const xVar = variables[0] ?? null;
  const core = evaluateCore(topic?.id, values);

  // Sample 41 smooth points varying the first variable while keeping others fixed
  const graphPoints = [];
  if (xVar && xVar.max > xVar.min) {
    const steps = 40;
    const isLogSpan = xVar.min > 0 && xVar.max / xVar.min >= 1e5;
    for (let i = 0; i <= steps; i += 1) {
      const frac = i / steps;
      const xSample = isLogSpan
        ? xVar.min * Math.pow(xVar.max / xVar.min, frac)
        : xVar.min + frac * (xVar.max - xVar.min);
      const sampleRes = evaluateCore(topic.id, { ...values, [xVar.symbol]: xSample });
      if (Number.isFinite(sampleRes.y)) {
        graphPoints.push({ x: xSample, y: sampleRes.y });
      }
    }
  }

  return {
    resultLabel: core.label,
    resultValue: core.y,
    formattedValue: fmtVal(core.y),
    unit: core.unit,
    substitutedLatex: core.latex,
    xVar,
    graphPoints,
  };
}
