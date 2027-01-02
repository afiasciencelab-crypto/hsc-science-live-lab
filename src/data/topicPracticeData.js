import { QUIZ_QUESTIONS } from '../components/QuickQuizModal';
import { CHAPTER_CREATIVE_QUESTIONS } from './chapterStudyGuide';
import { KINEMATICS_MASTER_EXAM } from './kinematicsMasteryData';
import { OPTICS_CH6_CQS, OPTICS_CH6_MCQS } from './opticsCh6Data';
import { SOLVED_EXAMPLES } from './solvedExamples';

const ADMISSION_TAG_RE = /ভর্তি|BUET|CUET|KUET|RUET|BUTEX|CKRUET|DU|ঢাবি|মেডিকেল|SUST/i;

// Map each Physics 2nd Paper Chapter 6 topic to its real OPTICS_CH6 simMode category
const OPTICS_TOPIC_SIM_MODE = {
  'optics-reflection-laws': 'mirror',
  'optics-plane-mirror-geometry': 'mirror',
  'optics-spherical-mirrors': 'mirror',
  'optics-refraction-proofs': 'refraction',
  'optics-fermat-principle': 'refraction',
  'snells-law-refraction': 'refraction',
  'optics-depth-fish-window': 'refraction',
  'optics-spherical-surface': 'lens',
  'thin-lens-equation': 'lens',
  'optics-newton-displacement': 'lens',
  'optics-aberration-achromatic': 'lens',
  'optics-prism-anatomy': 'prism',
  'optics-dispersion-cauchy': 'prism',
  'prism-minimum-deviation': 'prism',
  'optics-rainbow-resolving': 'prism',
  'optics-eye-defects': 'eye',
  'optics-instruments': 'instrument',
  'optics-terrestrial-galilean': 'instrument',
  'optics-camera-projector': 'instrument',
};

// Map each existing chapter CQ strictly to its primary matching topicId
const CHAPTER_CQ_TOPIC_MAP = {
  'cq-p1-ch1-1': 'vernier-calipers-measurement',
  'cq-p1-ch2-1': 'river-boat-velocity',
  'cq-p1-ch3-1': 'projectile-motion',
  'cq-p1-ch4-1': 'banking-of-roads',
  'cq-p1-ch5-1': 'kinetic-and-potential-energy',
  'cq-p1-ch6-1': 'orbital-velocity-satellite',
  'cq-p1-ch7-1': 'youngs-modulus',
  'cq-p1-ch8-1': 'simple-pendulum',
  'cq-p1-ch9-1': 'beats-frequency',
  'cq-p1-ch10-1': 'ideal-gas-law',
  'cq-p2-ch1-1': 'carnot-engine-efficiency',
  'cq-p2-ch2-1': 'coulombs-law',
  'cq-p2-ch3-1': 'ohms-law',
  'cq-p2-ch4-1': 'lorentz-magnetic-force',
  'cq-p2-ch5-1': 'transformer-turns-ratio',
  'cq-p2-ch7-1': 'youngs-double-slit',
  'cq-p2-ch8-1': 'einstein-photoelectric-effect',
  'cq-p2-ch9-1': 'radioactive-decay-law',
  'cq-p2-ch10-1': 'logic-gates-boolean',
  'cq-c1-ch1-1': 'solution-dilution-law',
  'cq-c1-ch2-1': 'bohr-model',
  'cq-c1-ch3-1': 'ionization-energy-trend',
  'cq-c1-ch4-1': 'ph-and-buffer-henderson',
  'cq-c1-ch5-1': 'vinegar-fermentation-reaction',
  'cq-c2-ch1-1': 'gas-laws',
  'cq-c2-ch2-1': 'markovnikov-addition',
  'cq-c2-ch3-1': 'acid-base-titration',
  'cq-c2-ch4-1': 'nernst-equation',
  'cq-c2-ch5-1': 'contact-process-sulfuric',
};

// Primary topicId for OPTICS_CH6_CQS so each optics CQ appears under the most relevant concept
const OPTICS_CQ_PRIMARY_TOPICS = {
  'cq-p2-ch6-1': ['prism-minimum-deviation', 'optics-prism-anatomy'],
  'cq-p2-ch6-2': ['thin-lens-equation', 'optics-spherical-surface'],
  'cq-p2-ch6-3': ['optics-instruments', 'optics-terrestrial-galilean'],
  'cq-p2-ch6-4': ['optics-eye-defects'],
  'cq-p2-ch6-5': ['snells-law-refraction', 'optics-depth-fish-window'],
  'cq-p2-ch6-6': ['optics-newton-displacement', 'optics-aberration-achromatic'],
  'cq-p2-ch6-7': ['optics-terrestrial-galilean', 'optics-instruments'],
  'cq-p2-ch6-8': ['prism-minimum-deviation', 'optics-rainbow-resolving'],
};

function normalizeOpticsMcq(item) {
  return {
    id: `opt-${item.id}`,
    question: item.q,
    options: item.opts,
    correctIndex: item.ans,
    explanation: item.exp,
  };
}

function normalizeQuizMcq(item) {
  return {
    id: `qq-${item.id}`,
    question: item.question,
    options: item.options,
    correctIndex: item.correctIndex,
    explanation: item.explanation,
    formulaHtml: item.formulaHtml,
  };
}

function normalizeKinematicsMcq(item) {
  return {
    id: `kin-${item.id}`,
    question: item.question,
    options: item.options,
    correctIndex: item.correctIndex,
    explanation: item.explanation,
    formulaHtml: item.formulaHtml,
  };
}

export function getTopicPracticeData(topic) {
  if (!topic?.id) {
    return { mcqs: [], cqs: [], admissionQuestions: [] };
  }

  const topicId = topic.id;
  const chapterId = topic.chapterId;

  // 1. MCQs matched strictly to this topic
  let mcqs = QUIZ_QUESTIONS.filter((q) => q.topicId === topicId).map(normalizeQuizMcq);

  if (topicId === 'kinematics-exam-hub' && Array.isArray(KINEMATICS_MASTER_EXAM?.questions)) {
    const existingIds = new Set(mcqs.map((m) => m.id));
    for (const q of KINEMATICS_MASTER_EXAM.questions) {
      const normalized = normalizeKinematicsMcq(q);
      if (!existingIds.has(normalized.id)) mcqs.push(normalized);
    }
  }

  const opticsMode = OPTICS_TOPIC_SIM_MODE[topicId];
  if (opticsMode) {
    const optMcqs = OPTICS_CH6_MCQS.filter((q) => q.simMode === opticsMode).map(normalizeOpticsMcq);
    const seenQuestions = new Set(mcqs.map((m) => m.question));
    for (const item of optMcqs) {
      if (!seenQuestions.has(item.question)) {
        mcqs.push(item);
        seenQuestions.add(item.question);
      }
    }
  }

  // 2. Creative Questions (CQ) matched strictly to this topic
  let cqs = [];
  if (chapterId === 'p2-ch6') {
    cqs = OPTICS_CH6_CQS.filter((cq) => {
      const mapped = OPTICS_CQ_PRIMARY_TOPICS[cq.id];
      return Array.isArray(mapped) && mapped.includes(topicId);
    });
  } else if (chapterId && Array.isArray(CHAPTER_CREATIVE_QUESTIONS[chapterId])) {
    cqs = CHAPTER_CREATIVE_QUESTIONS[chapterId].filter(
      (cq) => CHAPTER_CQ_TOPIC_MAP[cq.id] === topicId
    );
  }

  // 3. Admission exam questions matched strictly to this topic (BUET, BUTEX, CUET, KUET, DU, etc.)
  const admissionQuestions = SOLVED_EXAMPLES.filter(
    (ex) => ex.topicId === topicId && ADMISSION_TAG_RE.test(ex.boardTag || '')
  );

  return { mcqs, cqs, admissionQuestions };
}
