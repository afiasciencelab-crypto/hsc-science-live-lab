import { useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { FormulaRenderer } from '../../components/FormulaRenderer';
import { StickyCanvasShell } from '../../components/StickyCanvasShell';
import {
  OPTICS_CH6_CQS,
  OPTICS_CH6_FORMULA_SHEET,
  OPTICS_CH6_KNOWLEDGE,
  OPTICS_CH6_MATH_PROBLEMS,
  OPTICS_CH6_MCQS,
} from '../../data/opticsCh6Data';
import { Optics3DCanvas } from './Optics3DCanvas';

export function OpticsRefraction3DLab({ activeTab = 'simulation' }) {
  const [mu1, setMu1] = useState(1.0);
  const [mu2, setMu2] = useState(1.5);
  const [theta1, setTheta1] = useState(40);
  const [slabMode, setSlabMode] = useState(false);

  if (activeTab === 'formula') {
    return (
      <div className="glass-card rounded-2xl p-4 space-y-3">
        <FormulaRenderer latex="\mu_1 \sin i = \mu_2 \sin r \qquad \sin\theta_c = \frac{\mu_{\text{light}}}{\mu_{\text{dense}}} \qquad r = h\tan\theta_c" />
        <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
          আলো ঘন মাধ্যম থেকে হালকা মাধ্যমে যাওয়ার সময় আপতন কোণ সংকট কোণ (θc) ছাড়িয়ে গেলে পূর্ণ অভ্যন্তরীণ প্রতিফলন ঘটে। পানির নিচে থাকা মাছ এই কারণেই পুরো আকাশকে একটি উজ্জ্বল বৃত্তাকার জানালার ভেতরে দেখতে পায়।
        </p>
      </div>
    );
  }
  if (activeTab !== 'simulation') {
    return (
      <div className="glass-card rounded-2xl p-4 text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
        মরীচিকা, হীরার উজ্জ্বলতা এবং অপটিক্যাল ফাইবারের মাধ্যমে দ্রুতগতির ডেটা পরিবহন পূর্ণ অভ্যন্তরীণ প্রতিফলনের বাস্তব উদাহরণ।
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <StickyCanvasShell title="3D প্রতিসরণ, কাচ ফলক ও সংকট কোণ">
        <Optics3DCanvas mode="refraction" title="প্রতিসরণ সিমুলেশন" params={{ mu1, mu2, theta1, slabMode }} />
      </StickyCanvasShell>
      <div className="glass-card rounded-2xl p-3.5 space-y-3">
        <div className="flex gap-2">
          <button type="button" onClick={() => setSlabMode(false)} className={`rounded-xl px-3 py-1.5 text-xs font-bold ${!slabMode ? 'bg-sky-600 text-white' : 'glass-pill'}`}>একক বিভেদতল</button>
          <button type="button" onClick={() => setSlabMode(true)} className={`rounded-xl px-3 py-1.5 text-xs font-bold ${slabMode ? 'bg-sky-600 text-white' : 'glass-pill'}`}>সমান্তরাল কাচ ফলক</button>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <label className="text-xs font-bold">μ₁: {mu1.toFixed(2)}<input type="range" min={1.0} max={2.4} step={0.01} value={mu1} onChange={(e) => setMu1(Number(e.target.value))} className="w-full accent-sky-600" /></label>
          <label className="text-xs font-bold">μ₂: {mu2.toFixed(2)}<input type="range" min={1.0} max={2.4} step={0.01} value={mu2} onChange={(e) => setMu2(Number(e.target.value))} className="w-full accent-indigo-600" /></label>
          <label className="text-xs font-bold">আপতন কোণ: {theta1}°<input type="range" min={0} max={82} value={theta1} onChange={(e) => setTheta1(Number(e.target.value))} className="w-full accent-amber-500" /></label>
        </div>
      </div>
    </div>
  );
}

export function OpticsSpherical3DLab({ activeTab = 'simulation' }) {
  const [R, setR] = useState(2.2);
  const [u, setU] = useState(4.2);
  const [mu2, setMu2] = useState(1.5);

  if (activeTab === 'formula') {
    return (
      <div className="glass-card rounded-2xl p-4 space-y-2">
        <FormulaRenderer latex="\frac{\mu_1}{u} + \frac{\mu_2}{v} = \frac{\mu_2 - \mu_1}{R}" />
        <p className="text-sm text-slate-700 dark:text-slate-200">গোলীয় প্রতিসারক তলে গাউসের সমীকরণে উত্তল তলের জন্য R ধনাত্মক ও অবতল তলের জন্য R ঋণাত্মক ধরা হয়।</p>
      </div>
    );
  }
  if (activeTab !== 'simulation') {
    return <div className="glass-card rounded-2xl p-4 text-sm text-slate-700 dark:text-slate-200">কাচ গোলকের ভেতরের বায়ুর বুদবুদ দেখার সময় ও অ্যাকুয়ারিয়ামের মাছের অবস্থান নির্ণয়ে গোলীয় প্রতিসরণের সূত্র ব্যবহৃত হয়।</div>;
  }
  return (
    <div className="space-y-3">
      <StickyCanvasShell title="3D গোলীয় প্রতিসারক তল">
        <Optics3DCanvas mode="spherical" title="গোলীয় তলে প্রতিসরণ" params={{ R, u, mu1: 1.0, mu2 }} />
      </StickyCanvasShell>
      <div className="glass-card rounded-2xl p-3.5 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <label className="text-xs font-bold">R: {R.toFixed(1)}<input type="range" min={1.2} max={3.5} step={0.1} value={R} onChange={(e) => setR(Number(e.target.value))} className="w-full accent-sky-600" /></label>
        <label className="text-xs font-bold">u: {u.toFixed(1)}<input type="range" min={1.0} max={5.2} step={0.1} value={u} onChange={(e) => setU(Number(e.target.value))} className="w-full accent-emerald-600" /></label>
        <label className="text-xs font-bold">μ₂: {mu2.toFixed(2)}<input type="range" min={1.2} max={2.4} step={0.02} value={mu2} onChange={(e) => setMu2(Number(e.target.value))} className="w-full accent-indigo-600" /></label>
      </div>
    </div>
  );
}

export function OpticsLens3DLab({ activeTab = 'simulation' }) {
  const [lensType, setLensType] = useState('convex');
  const [f, setF] = useState(1.8);
  const [u, setU] = useState(3.6);
  const [muMedium, setMuMedium] = useState(1.0);
  const [secondLens, setSecondLens] = useState(false);

  if (activeTab === 'formula') {
    return (
      <div className="glass-card rounded-2xl p-4 space-y-2">
        <FormulaRenderer latex="\frac{1}{u} + \frac{1}{v} = \frac{1}{f} \qquad \frac{1}{f} = \left(\frac{\mu_L}{\mu_m}-1\right)\left(\frac{1}{r_1}-\frac{1}{r_2}\right)" />
        <p className="text-sm text-slate-700 dark:text-slate-200">কাচ লেন্সকে (μ = 1.5) পানিতে (μ = 1.33) ডোবালে আপেক্ষিক প্রতিসরাঙ্ক কমে যায় বলে এর ফোকাস দূরত্ব প্রায় ৪ গুণ বেড়ে যায়।</p>
      </div>
    );
  }
  if (activeTab !== 'simulation') {
    return <div className="glass-card rounded-2xl p-4 text-sm text-slate-700 dark:text-slate-200">ক্যামেরা, চশমা, প্রজেক্টর ও অণুবীক্ষণ যন্ত্রে উত্তল ও অবতল লেন্সের সমবায় ব্যবহার করে স্পষ্ট প্রতিবিম্ব তৈরি করা হয়।</div>;
  }
  return (
    <div className="space-y-3">
      <StickyCanvasShell title="3D পাতলা লেন্স ও সমবায় ল্যাব">
        <Optics3DCanvas mode="lens" title="3D লেন্স রশ্মিচিত্র" params={{ lensType, f, u, muLens: 1.5, muMedium, secondLens }} />
      </StickyCanvasShell>
      <div className="glass-card rounded-2xl p-3.5 space-y-3">
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setLensType('convex')} className={`rounded-xl px-3 py-1.5 text-xs font-bold ${lensType === 'convex' ? 'bg-sky-600 text-white' : 'glass-pill'}`}>উত্তল লেন্স</button>
          <button type="button" onClick={() => setLensType('concave')} className={`rounded-xl px-3 py-1.5 text-xs font-bold ${lensType === 'concave' ? 'bg-sky-600 text-white' : 'glass-pill'}`}>অবতল লেন্স</button>
          <button type="button" onClick={() => setSecondLens((s) => !s)} className={`rounded-xl px-3 py-1.5 text-xs font-bold ${secondLens ? 'bg-emerald-600 text-white' : 'glass-pill'}`}>২য় লেন্স যুক্ত করুন</button>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <label className="text-xs font-bold">f: {f.toFixed(1)}<input type="range" min={1.0} max={3.0} step={0.1} value={f} onChange={(e) => setF(Number(e.target.value))} className="w-full accent-sky-600" /></label>
          <label className="text-xs font-bold">u: {u.toFixed(1)}<input type="range" min={0.8} max={5.2} step={0.1} value={u} onChange={(e) => setU(Number(e.target.value))} className="w-full accent-emerald-600" /></label>
          <label className="text-xs font-bold">মাধ্যম μ: {muMedium.toFixed(2)}<input type="range" min={1.0} max={1.8} step={0.01} value={muMedium} onChange={(e) => setMuMedium(Number(e.target.value))} className="w-full accent-cyan-600" /></label>
        </div>
      </div>
    </div>
  );
}

export function OpticsEyeDefects3DLab({ activeTab = 'simulation' }) {
  const [defect, setDefect] = useState('myopia');
  const [withLens, setWithLens] = useState(true);
  const [distCm, setDistCm] = useState(200);
  const power = defect === 'myopia' ? -100 / distCm : 100 / 25 - 100 / Math.max(26, distCm);

  if (activeTab === 'formula') {
    return (
      <div className="glass-card rounded-2xl p-4 space-y-2">
        <FormulaRenderer latex="P_{\text{myopia}} = -\frac{100}{d_{\text{far}}\text{ (cm)}} \qquad P_{\text{hyper}} = \frac{100}{25} - \frac{100}{d_{\text{near}}\text{ (cm)}}" />
      </div>
    );
  }
  if (activeTab !== 'simulation') {
    return <div className="glass-card rounded-2xl p-4 text-sm text-slate-700 dark:text-slate-200">মায়োপিয়ায় অবতল এবং হাইপারমেট্রোপিয়ায় উত্তল চশমা ব্যবহার করে প্রতিবিম্বকে সঠিকভাবে রেটিনায় নিয়ে আসা হয়।</div>;
  }
  return (
    <div className="space-y-3">
      <StickyCanvasShell title="3D চোখের ত্রুটি ও সংশোধন">
        <Optics3DCanvas mode="eye" title={withLens ? 'চশমাসহ সঠিক ফোকাসিং' : 'চশমা ছাড়া ত্রুটিপূর্ণ ফোকাসিং'} params={{ defect, withLens }} />
      </StickyCanvasShell>
      <div className="glass-card rounded-2xl p-3.5 space-y-3">
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setDefect('myopia')} className={`rounded-xl px-3 py-1.5 text-xs font-bold ${defect === 'myopia' ? 'bg-sky-600 text-white' : 'glass-pill'}`}>মায়োপিয়া (হ্রস্বদৃষ্টি)</button>
          <button type="button" onClick={() => setDefect('hyper')} className={`rounded-xl px-3 py-1.5 text-xs font-bold ${defect === 'hyper' ? 'bg-sky-600 text-white' : 'glass-pill'}`}>হাইপারমেট্রোপিয়া (দীর্ঘদৃষ্টি)</button>
          <button type="button" onClick={() => setWithLens((v) => !v)} className={`rounded-xl px-3 py-1.5 text-xs font-bold ${withLens ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'}`}>{withLens ? 'চশমা পরা আছে' : 'চশমা খোলা'}</button>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
          <label className="flex-1 min-w-[200px]">{defect === 'myopia' ? 'দূরবিন্দু' : 'নিকটবিন্দু'}: {distCm} cm
            <input type="range" min={defect === 'myopia' ? 50 : 35} max={400} value={distCm} onChange={(e) => setDistCm(Number(e.target.value))} className="w-full accent-sky-600" />
          </label>
          <div className="rounded-xl bg-sky-500/15 px-3 py-2 text-sky-900 dark:text-sky-200">চশমার ক্ষমতা: {power > 0 ? '+' : ''}{power.toFixed(2)} D</div>
        </div>
      </div>
    </div>
  );
}

export function OpticsInstruments3DLab({ activeTab = 'simulation' }) {
  const [instrument, setInstrument] = useState('telescope');
  const [tubeLen, setTubeLen] = useState(6.0);
  const [fe, setFe] = useState(1.1);

  if (activeTab === 'formula') {
    return (
      <div className="glass-card rounded-2xl p-4 space-y-2">
        <FormulaRenderer latex="m_{\text{micro}} = \frac{v_o}{u_o}\left(1+\frac{D}{f_e}\right) \qquad m_{\text{tele}} = \frac{f_o}{f_e},\; L = f_o + f_e" />
      </div>
    );
  }
  if (activeTab !== 'simulation') {
    return <div className="glass-card rounded-2xl p-4 text-sm text-slate-700 dark:text-slate-200">অণুবীক্ষণ যন্ত্রে ক্ষুদ্র বস্তুকে বড় করে দেখা হয় (ছোট অভিলক্ষ্য), আর দূরবীক্ষণ যন্ত্রে দূরবর্তী মহাজাগতিক বস্তু থেকে বেশি আলো আনতে বড় অভিলক্ষ্য ব্যবহার করা হয়।</div>;
  }
  return (
    <div className="space-y-3">
      <StickyCanvasShell title="3D অণুবীক্ষণ ও দূরবীক্ষণ যন্ত্র">
        <Optics3DCanvas mode="instrument" title={instrument === 'telescope' ? 'নভো দূরবীক্ষণ যন্ত্র' : 'যৌগিক অণুবীক্ষণ যন্ত্র'} params={{ instrument, tubeLen, fe }} />
      </StickyCanvasShell>
      <div className="glass-card rounded-2xl p-3.5 space-y-3">
        <div className="flex gap-2">
          <button type="button" onClick={() => setInstrument('telescope')} className={`rounded-xl px-3 py-1.5 text-xs font-bold ${instrument === 'telescope' ? 'bg-sky-600 text-white' : 'glass-pill'}`}>দূরবীক্ষণ যন্ত্র</button>
          <button type="button" onClick={() => setInstrument('microscope')} className={`rounded-xl px-3 py-1.5 text-xs font-bold ${instrument === 'microscope' ? 'bg-sky-600 text-white' : 'glass-pill'}`}>অণুবীক্ষণ যন্ত্র</button>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="text-xs font-bold">নলের দৈর্ঘ্য: {tubeLen.toFixed(1)}<input type="range" min={3.5} max={7.5} step={0.1} value={tubeLen} onChange={(e) => setTubeLen(Number(e.target.value))} className="w-full accent-sky-600" /></label>
          <label className="text-xs font-bold">অভিনেত্রের ফোকাস: {fe.toFixed(1)}<input type="range" min={0.6} max={2.0} step={0.1} value={fe} onChange={(e) => setFe(Number(e.target.value))} className="w-full accent-emerald-600" /></label>
        </div>
      </div>
    </div>
  );
}

export function OpticsExamHubLab({ activeTab = 'simulation' }) {
  const [section, setSection] = useState(activeTab === 'formula' ? 'formulas' : 'math');
  const [picks, setPicks] = useState({});
  const [selectedMath, setSelectedMath] = useState(OPTICS_CH6_MATH_PROBLEMS[0]);

  const sections = [
    { id: 'math', label: '3D গাণিতিক সমস্যা' },
    { id: 'mcq', label: 'MCQ অনুশীলন' },
    { id: 'cq', label: 'সৃজনশীল (CQ)' },
    { id: 'formulas', label: 'সূত্র শীট' },
    { id: 'knowledge', label: 'জ্ঞান ও অনুধাবন' },
  ];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5">
        {sections.map((s) => (
          <button key={s.id} type="button" onClick={() => setSection(s.id)} className={`rounded-xl px-3 py-1.5 text-xs font-bold ${section === s.id ? 'bg-indigo-600 text-white' : 'glass-pill text-slate-700 dark:text-slate-200'}`}>
            {s.label}
          </button>
        ))}
      </div>

      {section === 'math' && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {OPTICS_CH6_MATH_PROBLEMS.map((m) => (
              <button key={m.id} type="button" onClick={() => setSelectedMath(m)} className={`rounded-xl px-2.5 py-1.5 text-xs font-bold ${selectedMath.id === m.id ? 'bg-sky-600 text-white' : 'glass-pill'}`}>
                {m.tag}
              </button>
            ))}
          </div>
          <StickyCanvasShell title={selectedMath.title}>
            <Optics3DCanvas mode={selectedMath.simMode} title={selectedMath.title} params={selectedMath.simParams} />
          </StickyCanvasShell>
          <div className="glass-card rounded-2xl p-4 space-y-2">
            <p className="text-sm font-semibold text-slate-900 dark:text-white">{selectedMath.statement}</p>
            <FormulaRenderer latex={selectedMath.formula} />
            <ul className="list-disc pl-5 text-xs space-y-1 text-slate-700 dark:text-slate-200">
              {selectedMath.steps.map((st) => <li key={st}>{st}</li>)}
            </ul>
            <div className="text-sm font-bold text-emerald-700 dark:text-emerald-300">উত্তর: {selectedMath.answer}</div>
          </div>
        </div>
      )}

      {section === 'mcq' && (
        <div className="space-y-2.5">
          {OPTICS_CH6_MCQS.map((item, idx) => (
            <div key={item.id} className="glass-card rounded-2xl p-3.5 space-y-2">
              <p className="text-sm font-semibold text-slate-900 dark:text-white">{idx + 1}. {item.q}</p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {item.opts.map((opt, oi) => {
                  const chosen = picks[item.id] === oi;
                  const right = oi === item.ans;
                  return (
                    <button key={opt} type="button" onClick={() => setPicks((p) => ({ ...p, [item.id]: oi }))} className={`rounded-lg border px-2 py-1.5 text-xs font-bold ${chosen ? (right ? 'border-emerald-500 bg-emerald-500/20 text-emerald-800 dark:text-emerald-200' : 'border-rose-500 bg-rose-500/20 text-rose-800 dark:text-rose-200') : 'border-slate-200 bg-white/75 dark:border-white/10 dark:bg-slate-800/70'}`}>
                      {opt}
                    </button>
                  );
                })}
              </div>
              {picks[item.id] !== undefined && (
                <p className="flex items-start gap-1.5 text-xs text-slate-600 dark:text-slate-300">
                  <CheckCircle2 className={`h-3.5 w-3.5 shrink-0 mt-0.5 ${picks[item.id] === item.ans ? 'text-emerald-600' : 'text-amber-500'}`} />
                  <span>{item.exp}</span>
                </p>
              )}
            </div>
          ))}
        </div>
      )}

      {section === 'cq' && (
        <div className="space-y-3">
          {OPTICS_CH6_CQS.map((cq) => (
            <div key={cq.id} className="glass-card rounded-2xl p-4 space-y-2.5">
              <span className="inline-block rounded-lg bg-indigo-500/15 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700 dark:text-indigo-200">{cq.boardTag}</span>
              <p className="text-sm font-medium text-slate-900 dark:text-white">{cq.stem}</p>
              <div className="space-y-2">
                {cq.parts.map((pt) => (
                  <div key={pt.label} className="rounded-xl border border-slate-200/70 p-2.5 text-xs dark:border-white/10">
                    <div className="font-bold text-slate-900 dark:text-white">{pt.label}) {pt.question} <span className="text-slate-500">({pt.mark})</span></div>
                    <p className="mt-1 text-slate-700 dark:text-slate-300">{pt.answer}</p>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {section === 'formulas' && (
        <div className="space-y-3">
          {OPTICS_CH6_FORMULA_SHEET.map((grp) => (
            <div key={grp.group} className="glass-card rounded-2xl p-4 space-y-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">{grp.group}</h3>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {grp.items.map((it) => (
                  <div key={it.label} className="rounded-xl bg-white/70 p-2.5 dark:bg-slate-900/60">
                    <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">{it.label}</div>
                    <FormulaRenderer latex={it.latex} />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {section === 'knowledge' && (
        <div className="space-y-2">
          {OPTICS_CH6_KNOWLEDGE.map((it) => (
            <div key={it.q} className="glass-card rounded-2xl p-3.5 text-xs space-y-1">
              <div className="font-bold text-slate-900 dark:text-white">{it.q}</div>
              <p className="text-slate-700 dark:text-slate-300">{it.a}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
