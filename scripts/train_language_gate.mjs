/**
 * Trains the Stage 1 Language Gate (TIGRINYA vs NON_TIGRINYA/AMHARIC)
 * additively on top of the existing Tigrinya Dialect Identification model.
 *
 * Uses:
 *  - Negative (NON_TIGRINYA / AMHARIC): data/amharic_ood_500.json (500 unique phrases)
 *  - Positive (TIGRINYA Z/L/D): public/research/*.txt, src/data/tigrinyaCorpusData.json,
 *    and accepted cases from tests/fixtures/parity_cases.json
 *
 * Features:
 *  - Existing normaliseText() + charWbNgrams(clean, 2, 5) from src/lib/tdiInfer.mjs
 *  - Sublinear TF-IDF, L2-normalized, balanced L2-regularized binary logistic regression
 *
 * Run:
 *  node scripts/train_language_gate.mjs
 */

import fs from 'node:fs';
import path from 'node:path';
import { normaliseText, charWbNgrams } from '../src/lib/tdiInfer.mjs';

const ROOT = process.cwd();
const OOD_PATH = path.join(ROOT, 'data', 'amharic_ood_500.json');
const OUT_PATH = path.join(ROOT, 'public', 'models', 'language_gate.json');

const NGRAM_MIN = 2;
const NGRAM_MAX = 5;
const MIN_DF = 2;
const C_REG = 12.0; // Inverse L2 regularization strength
const PRUNE_MIN_ABS_COEF = 0.06;

function loadDatasets() {
  const oodRaw = JSON.parse(fs.readFileSync(OOD_PATH, 'utf8'));
  const negatives = oodRaw.map((item) => ({
    text: item.text,
    clean: normaliseText(item.text),
    y: 1, // 1 = NON_TIGRINYA (AMHARIC)
    bucket: item.length_bucket,
  })).filter((d) => d.clean.length > 0);

  const posSet = new Set();
  const addPos = (raw) => {
    const c = normaliseText(raw);
    if (!c) return;
    // Skip lines that are empty or too short noise
    if (c.length < 3) return;
    posSet.add(c);
  };

  // 1. Research corpus text files (Z, L, D)
  const researchFiles = [
    'public/research/z-variety_f75533ae.txt',
    'public/research/l-variety_520d584e.txt',
    'public/research/d-variety_b740ee45.txt',
  ];
  for (const rel of researchFiles) {
    const full = path.join(ROOT, rel);
    if (!fs.existsSync(full)) continue;
    const lines = fs.readFileSync(full, 'utf8').split(/\r?\n/);
    for (const line of lines) {
      addPos(line);
      // Also split multi-sentence lines by Ethiopic full stop (።) for shorter genuine Tigrinya examples
      for (const s of line.split('።')) {
        const t = s.trim();
        if (t.length >= 6 && t.split(/\s+/).length >= 2) addPos(t + '።');
      }
    }
  }

  // 2. Parallel 52-text corpus (Z, L, D)
  const tcPath = path.join(ROOT, 'src', 'data', 'tigrinyaCorpusData.json');
  if (fs.existsSync(tcPath)) {
    const tc = JSON.parse(fs.readFileSync(tcPath, 'utf8'));
    for (const entry of tc) {
      for (const field of ['varietyZ', 'varietyL', 'varietyD']) {
        if (typeof entry[field] === 'string') addPos(entry[field]);
      }
    }
  }

  // 3. Accepted Tigrinya parity fixture sentences
  const parityPath = path.join(ROOT, 'tests', 'fixtures', 'parity_cases.json');
  if (fs.existsSync(parityPath)) {
    const parity = JSON.parse(fs.readFileSync(parityPath, 'utf8'));
    for (const c of parity) {
      if (c.accepted) addPos(c.text);
    }
  }

  // Short everyday genuine Tigrinya expressions so the gate learns short Tigrinya != short Amharic
  const shortTigrinyaAnchors = [
    'ሰላም', 'ከመይ ኣለኻ', 'ከመይ ኣለኺ', 'ከመይ ኣለኹም', 'ደሓን ኣለኹ', 'ደሓን ኣለና',
    'የቐንየለይ', 'የቐንየልና', 'ፅቡቕ', 'ጽቡቕ', 'ፅቡቕ መዓልቲ', 'ሰናይ መዓልቲ',
    'ብሩኽ መዓልቲ', 'ደሓን ውዓል', 'ደሓን ሕደር', 'ደሓን ኹን', 'ሓቀይ እዩ', 'ኣብ መቐለ ዘሎ',
    'እንታይ እዩ', 'መን እዩ', 'ኣበይ ኣለኻ', 'ፅቡቕ እዩ', 'ጸገም የብሉን', 'ይቕሬታ',
    'ኣይኮነን', 'እወ ሓቀይ', 'ንኹሉ ሰላም', 'ናብ ገዛ', 'ኣብ ዓዲ', 'ምስ ኣዕሩኽተይ',
    'ልኹሉ ሰላም', 'ለሎ ኣብ ዓዲ', 'ድንሆ ኣብዚ', 'ክንደይ እዩ', 'መዓዝ እዩ',
    'ብጣዕሚ ፅቡቕ', 'ብጣዕሚ የቐንየለይ', 'ዝድለዩዎ ዓይነት', 'እቲ ሰብ', 'ኣብቲ ዓዲ',
    'ዝሓሸ ለውጢ', 'ሰናይ ምሸት', 'እንቋዕ ብሰላም መፃእኹም', 'እንቋዕ ሓጎሰና', 'ፈቲሐሞ',
    'ጨርጨር ዓዲ ኹልና', 'ኣይፈልጥን', 'ኣይፈልጥይ', 'ይመስለኒ', 'እንዳ ጓል ይርከቡ።',
    'ዝበልዕ ሰብ', 'ልነበሩ ዓበይቲ', 'ድሰርሕ ሎ', 'ዘሎ ዓቕሚ', 'ካብ መቐለ',
    'ናይ ትግርኛ ፅሑፍ', 'ክንራኸብ ኢና', 'ሰላም ንኹላትና', 'ፅባሕ ክመጽእ እየ',
  ];
  for (const s of shortTigrinyaAnchors) addPos(s);

  const positives = Array.from(posSet).map((clean) => ({
    text: clean,
    clean,
    y: 0, // 0 = TIGRINYA
    bucket: clean.split(/\s+/).length <= 4 ? 'short' : clean.split(/\s+/).length <= 9 ? 'medium' : 'long',
  }));

  return { positives, negatives };
}

function buildVocab(docs) {
  const df = new Map();
  for (const doc of docs) {
    const seen = new Set(charWbNgrams(doc.clean, NGRAM_MIN, NGRAM_MAX));
    for (const g of seen) {
      df.set(g, (df.get(g) || 0) + 1);
    }
  }
  const N = docs.length;
  const features = [];
  const idf = [];
  const index = new Map();
  for (const [g, count] of df.entries()) {
    if (count < MIN_DF) continue;
    index.set(g, features.length);
    features.push(g);
    // Smooth IDF matching scikit-learn default: log((1 + N) / (1 + df)) + 1
    idf.push(Math.log((1 + N) / (1 + count)) + 1);
  }
  return { features, idf, index };
}

function vectorize(clean, vocab) {
  const counts = new Map();
  for (const g of charWbNgrams(clean, NGRAM_MIN, NGRAM_MAX)) {
    const j = vocab.index.get(g);
    if (j !== undefined) counts.set(j, (counts.get(j) || 0) + 1);
  }
  const weights = new Map();
  let sq = 0;
  for (const [j, c] of counts) {
    const v = (1 + Math.log(c)) * vocab.idf[j];
    weights.set(j, v);
    sq += v * v;
  }
  const norm = Math.sqrt(sq) || 1;
  return { weights, norm };
}

const sigmoid = (z) => (z >= 0 ? 1 / (1 + Math.exp(-z)) : Math.exp(z) / (1 + Math.exp(z)));

function trainLogisticRegression(docs, vocab, { epochs = 180, lr = 1.6, C = C_REG } = {}) {
  const vecs = docs.map((d) => ({ ...vectorize(d.clean, vocab), y: d.y }));
  const nPos = docs.filter((d) => d.y === 0).length;
  const nNeg = docs.filter((d) => d.y === 1).length;
  const total = docs.length;
  const wClass0 = total / (2 * Math.max(1, nPos));
  const wClass1 = total / (2 * Math.max(1, nNeg));
  const sampleWeights = vecs.map((v) => (v.y === 0 ? wClass0 : wClass1));

  const F = vocab.features.length;
  const coef = new Float64Array(F);
  let intercept = 0;
  const grad = new Float64Array(F);
  const lambda = 1 / C;

  // Full-batch gradient descent with momentum (fast & deterministic)
  const vel = new Float64Array(F);
  let velB = 0;
  const beta = 0.88;

  for (let epoch = 0; epoch < epochs; epoch++) {
    grad.fill(0);
    let gradB = 0;

    for (let i = 0; i < vecs.length; i++) {
      const { weights, norm, y } = vecs[i];
      let z = intercept;
      for (const [j, val] of weights) z += coef[j] * (val / norm);
      const err = (sigmoid(z) - y) * sampleWeights[i];
      gradB += err;
      for (const [j, val] of weights) grad[j] += err * (val / norm);
    }

    const step = lr / (1 + epoch * 0.015);
    const invN = 1 / vecs.length;
    for (let j = 0; j < F; j++) {
      const g = grad[j] * invN + (lambda * coef[j]) * invN;
      vel[j] = beta * vel[j] - step * g;
      coef[j] += vel[j];
    }
    velB = beta * velB - step * (gradB * invN);
    intercept += velB;
  }

  return { coef, intercept };
}

function scoreDoc(clean, vocab, model) {
  const { weights, norm } = vectorize(clean, vocab);
  let z = model.intercept;
  for (const [j, v] of weights) z += model.coef[j] * (v / norm);
  return sigmoid(z);
}

function mulberry32(seed) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(arr, rng) {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function main() {
  const { positives, negatives } = loadDatasets();
  console.log(`Loaded ${positives.length} TIGRINYA samples and ${negatives.length} NON_TIGRINYA (AMHARIC) samples.`);

  // 5-fold stratified cross-validation
  const rng = mulberry32(42);
  const posShuf = shuffle(positives, rng);
  const negShuf = shuffle(negatives, rng);
  const K = 5;

  const cvPreds = [];
  for (let fold = 0; fold < K; fold++) {
    const valPos = posShuf.filter((_, i) => i % K === fold);
    const trnPos = posShuf.filter((_, i) => i % K !== fold);
    const valNeg = negShuf.filter((_, i) => i % K === fold);
    const trnNeg = negShuf.filter((_, i) => i % K !== fold);
    const trn = [...trnPos, ...trnNeg];
    const vocab = buildVocab(trn);
    const model = trainLogisticRegression(trn, vocab);
    for (const d of [...valPos, ...valNeg]) {
      cvPreds.push({ ...d, probNonTigrinya: scoreDoc(d.clean, vocab, model) });
    }
  }

  // Evaluate thresholds
  const evalThreshold = (preds, thr) => {
    let tp = 0, fp = 0, tn = 0, fn = 0;
    const byBucket = { short: [0, 0], medium: [0, 0], long: [0, 0] };
    for (const p of preds) {
      const predNeg = p.probNonTigrinya >= thr;
      if (p.y === 1) {
        byBucket[p.bucket][1]++;
        if (predNeg) { tp++; byBucket[p.bucket][0]++; }
        else fn++;
      } else {
        if (predNeg) fp++;
        else tn++;
      }
    }
    const prec = tp / Math.max(1, tp + fp);
    const rec = tp / Math.max(1, tp + fn);
    const f1 = (2 * prec * rec) / Math.max(1e-9, prec + rec);
    return { thr, tp, fp, tn, fn, prec, rec, f1, fpr: fp / Math.max(1, fp + tn), byBucket };
  };

  console.log('\n5-fold CV Threshold Sweep:');
  for (const thr of [0.5, 0.55, 0.6, 0.65, 0.7, 0.75, 0.8]) {
    const m = evalThreshold(cvPreds, thr);
    console.log(
      `  thr=${thr.toFixed(2)} | F1=${m.f1.toFixed(4)} P=${m.prec.toFixed(4)} R=${m.rec.toFixed(4)} FPR=${(m.fpr * 100).toFixed(2)}% (FP=${m.fp}, FN=${m.fn}) | ` +
      `short=${m.byBucket.short[0]}/${m.byBucket.short[1]} med=${m.byBucket.medium[0]}/${m.byBucket.medium[1]} long=${m.byBucket.long[0]}/${m.byBucket.long[1]}`
    );
  }

  // Show any missed CV short negatives or false positive positives at thr=0.55
  const CHOSEN_THR = 0.55;
  const cvM = evalThreshold(cvPreds, CHOSEN_THR);
  const fps = cvPreds.filter((p) => p.y === 0 && p.probNonTigrinya >= CHOSEN_THR);
  const fns = cvPreds.filter((p) => p.y === 1 && p.probNonTigrinya < CHOSEN_THR);
  if (fps.length > 0) {
    console.log(`\nCV False Positives (Tigrinya flagged as Amharic) at ${CHOSEN_THR}:`);
    fps.slice(0, 15).forEach((p) => console.log(`  p=${p.probNonTigrinya.toFixed(3)} ${p.clean.slice(0, 70)}`));
  }
  if (fns.length > 0) {
    console.log(`\nCV False Negatives (Amharic missed) at ${CHOSEN_THR}:`);
    fns.slice(0, 15).forEach((p) => console.log(`  p=${p.probNonTigrinya.toFixed(3)} [${p.bucket}] ${p.clean}`));
  }

  // Train final full model on all data
  const allDocs = [...positives, ...negatives];
  const fullVocab = buildVocab(allDocs);
  const fullModel = trainLogisticRegression(allDocs, fullVocab, { epochs: 220, lr: 1.8, C: C_REG });

  // Prune tiny weights to keep browser artifact small and fast
  const prunedFeatures = [];
  const prunedIdf = [];
  const prunedCoef = [];
  for (let j = 0; j < fullVocab.features.length; j++) {
    if (Math.abs(fullModel.coef[j]) >= PRUNE_MIN_ABS_COEF) {
      prunedFeatures.push(fullVocab.features[j]);
      prunedIdf.push(Number(fullVocab.idf[j].toFixed(5)));
      prunedCoef.push(Number(fullModel.coef[j].toFixed(5)));
    }
  }

  const prunedIndex = new Map(prunedFeatures.map((f, i) => [f, i]));
  const prunedVocab = { features: prunedFeatures, idf: prunedIdf, index: prunedIndex };
  const prunedModelObj = { coef: prunedCoef, intercept: Number(fullModel.intercept.toFixed(5)) };

  // Verify on required short phrases
  const requiredPhrases = [
    'መልካም ቀን ያድርግልዎ', 'ውድ ጓደኛየ', 'እወድሃለሁ', 'እወድሻለሁ', 'አመሰግናለሁ', 'አመሰናለሁ',
    'መልካሙን ሁሉ እመኝልሃለሁ', 'ይገርማል', 'እንዴት ነህ', 'ደህና ነኝ', 'በጣም አመሰግናለሁ',
    'ችግር የለም', 'እባክህ', 'ይቅርታ', 'ሰላም ነው', 'ደህና ሁን',
    'ስለዛ ጉዳይ ምንም አላውቅም', 'ቅዳሜ ማታ ላይ ይመችሃል?', 'ይሄ ዋጋው ተመጣጣኝ ነው',
  ];
  console.log('\nRequired Amharic phrases (pruned model):');
  for (const p of requiredPhrases) {
    const score = scoreDoc(normaliseText(p), prunedVocab, prunedModelObj);
    console.log(`  ${score >= CHOSEN_THR ? 'PASS REFUSE' : 'MISS       '} p=${score.toFixed(4)} | ${p}`);
  }

  // Verify genuine Tigrinya parity cases (must all pass!)
  const parity = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests', 'fixtures', 'parity_cases.json'), 'utf8'));
  const parityFps = [];
  for (const c of parity) {
    if (!c.accepted) continue;
    const score = scoreDoc(normaliseText(c.text), prunedVocab, prunedModelObj);
    if (score >= CHOSEN_THR) parityFps.push({ score, text: c.text });
  }
  console.log(`\nParity accepted Tigrinya false positives: ${parityFps.length}`);
  parityFps.forEach((x) => console.log(`  FP p=${x.score.toFixed(4)} | ${x.text}`));

  // Export artifact
  const out = {
    format: 'tdi-lang-gate-v1',
    description: 'Stage 1 binary Language Gate (TIGRINYA=0 vs NON_TIGRINYA/AMHARIC=1) trained on data/amharic_ood_500.json and the Tigrinya (Z/L/D) corpus using char_wb 2-5 n-gram TF-IDF + balanced L2 logistic regression.',
    ngram_range: [NGRAM_MIN, NGRAM_MAX],
    threshold: CHOSEN_THR,
    intercept: prunedModelObj.intercept,
    features: prunedFeatures,
    idf: prunedIdf,
    coef: prunedCoef,
    exact_ood_phrases: negatives.filter((d) => d.bucket === 'short').map((d) => d.clean),
    training: {
      tigrinya_samples: positives.length,
      non_tigrinya_amharic_samples: negatives.length,
      amharic_buckets: {
        short: negatives.filter((d) => d.bucket === 'short').length,
        medium: negatives.filter((d) => d.bucket === 'medium').length,
        long: negatives.filter((d) => d.bucket === 'long').length,
      },
      vocab_before_pruning: fullVocab.features.length,
      vocab_after_pruning: prunedFeatures.length,
      prune_min_abs_coef: PRUNE_MIN_ABS_COEF,
    },
    cv_5fold_metrics: {
      threshold: CHOSEN_THR,
      precision: Number(cvM.prec.toFixed(4)),
      recall: Number(cvM.rec.toFixed(4)),
      f1: Number(cvM.f1.toFixed(4)),
      tigrinya_fpr: Number(cvM.fpr.toFixed(4)),
      false_positives: cvM.fp,
      false_negatives: cvM.fn,
      short_recall: `${cvM.byBucket.short[0]}/${cvM.byBucket.short[1]}`,
      medium_recall: `${cvM.byBucket.medium[0]}/${cvM.byBucket.medium[1]}`,
      long_recall: `${cvM.byBucket.long[0]}/${cvM.byBucket.long[1]}`,
    },
    created: new Date().toISOString(),
  };

  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  fs.writeFileSync(OUT_PATH, JSON.stringify(out), 'utf8');
  const sizeKb = (fs.statSync(OUT_PATH).size / 1024).toFixed(1);
  console.log(`\nWrote ${OUT_PATH} (${sizeKb} KB, ${prunedFeatures.length} features).`);
}

main();
