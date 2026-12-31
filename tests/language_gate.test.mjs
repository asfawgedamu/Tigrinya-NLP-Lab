import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { normaliseText, charWbNgrams } from '../src/lib/tdiInfer.mjs';

const ROOT = process.cwd();
const OOD_PATH = path.join(ROOT, 'data', 'amharic_ood_500.json');
const GATE_PATH = path.join(ROOT, 'public', 'models', 'language_gate.json');
const PARITY_PATH = path.join(ROOT, 'tests', 'fixtures', 'parity_cases.json');

const REQUIRED_SHORT = [
  'መልካም ቀን ያድርግልዎ',
  'ውድ ጓደኛየ',
  'እወድሃለሁ',
  'እወድሻለሁ',
  'አመሰግናለሁ',
  'አመሰናለሁ',
  'መልካሙን ሁሉ እመኝልሃለሁ',
  'ይገርማል',
  'እንዴት ነህ',
  'ደህና ነኝ',
  'በጣም አመሰግናለሁ',
  'ችግር የለም',
  'እባክህ',
  'ይቅርታ',
  'ሰላም ነው',
  'ደህና ሁን',
];

const REQUIRED_MEDIUM = [
  'ስለዛ ጉዳይ ምንም አላውቅም',
  'ቅዳሜ ማታ ላይ ይመችሃል?',
  'ይሄ ዋጋው ተመጣጣኝ ነው',
];

const sigmoid = (z) => (z >= 0 ? 1 / (1 + Math.exp(-z)) : Math.exp(z) / (1 + Math.exp(z)));

function scoreGate(gate, text) {
  const clean = normaliseText(text);
  const index = new Map(gate.features.map((f, i) => [f, i]));
  const counts = new Map();
  for (const g of charWbNgrams(clean, gate.ngram_range[0], gate.ngram_range[1])) {
    const j = index.get(g);
    if (j !== undefined) counts.set(j, (counts.get(j) || 0) + 1);
  }
  let sq = 0;
  const weighted = [];
  for (const [j, c] of counts) {
    const v = (1 + Math.log(c)) * gate.idf[j];
    weighted.push([j, v]);
    sq += v * v;
  }
  const norm = Math.sqrt(sq) || 1;
  let z = gate.intercept;
  for (const [j, v] of weighted) z += gate.coef[j] * (v / norm);
  return {
    prob: sigmoid(z),
    exact: gate.exact_ood_phrases.includes(clean),
  };
}

test('data/amharic_ood_500.json has 500 unique valid Amharic phrases with 200/150/150 buckets', () => {
  const rows = JSON.parse(fs.readFileSync(OOD_PATH, 'utf8'));
  assert.equal(rows.length, 500);

  const counts = { short: 0, medium: 0, long: 0 };
  const seen = new Set();
  for (const row of rows) {
    assert.equal(typeof row.text, 'string');
    assert.ok(row.text.trim().length > 0);
    assert.equal(row.label, 'NON_TIGRINYA');
    assert.equal(row.sublabel, 'AMHARIC');
    assert.ok(['short', 'medium', 'long'].includes(row.length_bucket));
    assert.ok(/[\u1200-\u137F]/.test(row.text), `Missing Ge'ez script: ${row.text}`);
    assert.ok(!/[a-zA-Z<>\u0590-\u05FF]/.test(row.text), `Unexpected non-Ge'ez characters: ${row.text}`);
    assert.ok(!seen.has(row.text), `Duplicate phrase: ${row.text}`);
    seen.add(row.text);
    counts[row.length_bucket]++;
  }

  assert.deepEqual(counts, { short: 200, medium: 150, long: 150 });
  for (const req of [...REQUIRED_SHORT, ...REQUIRED_MEDIUM]) {
    assert.ok(seen.has(req), `Missing required phrase: ${req}`);
  }
});

test('language_gate.json refuses all required short and medium Amharic phrases by model score', () => {
  const gate = JSON.parse(fs.readFileSync(GATE_PATH, 'utf8'));
  assert.equal(gate.format, 'tdi-lang-gate-v1');
  assert.deepEqual(gate.ngram_range, [2, 5]);
  assert.equal(gate.features.length, gate.idf.length);
  assert.equal(gate.features.length, gate.coef.length);

  for (const phrase of [...REQUIRED_SHORT, ...REQUIRED_MEDIUM]) {
    const res = scoreGate(gate, phrase);
    assert.ok(
      res.prob >= gate.threshold,
      `Expected model score >= ${gate.threshold} for "${phrase}", got ${res.prob.toFixed(4)}`
    );
  }
});

test('language_gate.json produces zero false positives on accepted Tigrinya parity cases', () => {
  const gate = JSON.parse(fs.readFileSync(GATE_PATH, 'utf8'));
  const parity = JSON.parse(fs.readFileSync(PARITY_PATH, 'utf8'));
  const exactSet = new Set(gate.exact_ood_phrases);
  const fps = [];

  for (const c of parity) {
    if (!c.accepted) continue;
    const clean = normaliseText(c.text);
    const res = scoreGate(gate, c.text);
    if (exactSet.has(clean) || res.prob >= gate.threshold) {
      fps.push({ text: c.text, prob: res.prob, exact: exactSet.has(clean) });
    }
  }

  assert.equal(fps.length, 0, `False positives on Tigrinya parity cases: ${JSON.stringify(fps)}`);
});
