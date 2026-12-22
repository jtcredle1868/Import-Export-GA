import test from 'node:test';
import assert from 'node:assert/strict';
import { rows, csv, byMonth, annualFacts } from '../lib/sources.js';
import { buildModel, ols, fullYears, ytd } from '../lib/analysis.js';
import { rateFactor } from '../lib/scoring.js';
import { redact } from '../lib/http.js';
import * as B from '../lib/baseline.js';
import * as R from '../public/report.js';
import { PRESETS, project } from '../public/scenario.js';

const near = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `${a} is not within ${tol} of ${b}`);
test('rebuilt figures agree with what survived in the file', () => {
  const o = buildModel({}).outlook;
  near(o.r2, 0.9662, 5e-5); near(o.years[1].exports, 67.21, .005);
  [4.50, 4.79, 5.09].forEach((v, i) => near(o.years[i].exports * B.chemicalShare, v, .006));
  const p = Object.fromEntries(B.partners.rows.map(r => [r.name, r.value]));
  near(p.China + p.India, 881.2, .01); near(881.2 / B.partners.total, .352, .0005);
  const ex = B.chapters.filter(c => ['29', '30', '38', '39', '47'].includes(c.hs)).reduce((s, c) => s + c.exports, 0); near(ex, 7.65, .01);
  near(69.8 * .0674, 4.71, .01); near(69.8 * .0334, 2.33, .01);
});
test('scenario presets land on the file’s stress cases', () => {
  const o = buildModel({}).outlook;
  near(project(o, PRESETS.bear).at(-1).value, 4.4, .05); near(project(o, PRESETS.bull).at(-1).value, 5.6, .05);
});
test('parsers', () => {
  assert.deepEqual(rows([['a', 'b'], ['1', '2']]), [{ a: '1', b: '2' }]); assert.deepEqual(rows(null), []);
  assert.deepEqual(csv('observation_date,X\n2025-01-01,3.5\n2025-02-01,.\n2025-03-01,\n'), [{ t: '2025-01', v: 3.5 }]);
  assert.deepEqual(byMonth([{ time: '2025-01', H: '29', V: '5' }, { time: '2025-01', H: '29', V: '2' }], 'H', 'V'), { 29: { '2025-01': 7 } });
  const f = { Revenues: { units: { USD: [{ start: '2024-01-01', end: '2024-12-31', form: '10-K', filed: '2025-02-01', val: 1 }, { start: '2024-01-01', end: '2024-12-31', form: '10-K', filed: '2026-02-01', val: 2 }, { start: '2024-10-01', end: '2024-12-31', form: '10-K', filed: '2025-02-01', val: 9 }] } } };
  assert.equal(annualFacts(f, ['Revenues'])['2024-12-31'].v, 2);
});
test('annual totals ignore incomplete years', () => {
  const m = {}; for (let i = 1; i <= 12; i++) m[`2024-${String(i).padStart(2, '0')}`] = 1; m['2025-01'] = 5; m['2025-02'] = 5;
  assert.deepEqual(fullYears(m), { 2024: 12 }); assert.equal(ytd(m, '2025-01'), 5); assert.equal(ytd(m, '2024-03'), 3);
});
test('ratings stay in range and keys are redacted', () => {
  for (const impact of [1, 4]) for (const likelihood of [1, 4]) for (const signal of [-1, 0, 1]) { const { level } = rateFactor({ impact, likelihood, signal }); assert.ok(level >= 0 && level <= 4); }
  assert.equal(redact('https://x/?a=1&key=SECRET&b=2'), 'https://x/?a=1&key=***&b=2'); assert.equal(redact('api_key=S'), 'api_key=***');
});
// Synthetic Census snapshot: checks the plumbing, not real values.
export function fakeCensus() {
  const mon = k => { const o = {}; for (let y = 2021; y <= 2026; y++) for (let m = 1; m <= (y === 2026 ? 9 : 12); m++) o[`${y}-${String(m).padStart(2, '0')}`] = k * (1 + (y - 2021) * .1); return o; };
  const flow = k => ({ latest: '2026-09', months: Object.keys(mon(1)), total: mon(k * 4e9), chapters: Object.fromEntries(B.chapters.map((c, i) => [c.hs, mon(k * (i + 1) * 1e7)])), naics: mon(k * 3e8), partners: [{ code: '5700', name: 'China', hs: '29', value: 6e8 }, { code: '4280', name: 'Germany', hs: '29', value: 4e8 }], products: [{ code: '290110', name: 'Test product', value: 5e7 }], port: [{ hs: '29', value: 1e8 }] });
  return { fetchedAt: '2026-11-01T00:00:00Z', data: { asOf: '2026-09', exports: flow(1), imports: flow(2) } };
}
test('live data replaces the file and refits the outlook', () => {
  const m = buildModel({ census: fakeCensus() });
  assert.equal(m.history.at(-1).src, 'census'); assert.equal(m.history.find(h => h.year === 2014).src, 'file'); assert.equal(m.outlook.shareSrc, 'census');
  near(m.chapters.rows[1].exports, 9 * 2e7 * 1.5 / 1e9, 1e-9); near(m.chapters.rows[1].exportsYoy, (1.5 / 1.4 - 1) * 100, 1e-6);
  assert.match(m.factors.find(f => f.id === 'tariffs').signal.text, /60%/); assert.equal(m.repairs.filter(r => r.how === 'live' && !r.restored).length, 0);
});
test('every report type renders in every format, escaped', () => {
  for (const live of [{}, { census: fakeCensus(), register: { data: { docs: [{ agency: 'epa', title: '<img src=x>|', type: 'Rule', date: '2026-10-01', abstract: '' }] } } }]) for (const type of Object.keys(R.TYPES)) {
    const r = R.build(buildModel(live), [], { type, on: R.TYPES[type].on }), h = R.html(r);
    assert.ok(!/undefined|NaN|<img/.test(h), type); assert.ok(!/undefined|NaN/.test(R.markdown(r) + R.csv(r)), type);
  }
});
