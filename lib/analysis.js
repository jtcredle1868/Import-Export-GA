// Turns baseline + live snapshots into the single model that the pages and reports read.
import * as B from './baseline.js';
import { rateFactor, LEVELS } from './scoring.js';

const sum = a => a.reduce((s, x) => s + x, 0);
const yoy = (a, b) => (b ? (a / b - 1) * 100 : null);
export const shiftYear = (ym, n) => `${+ym.slice(0, 4) + n}${ym.slice(4)}`;

export function ols(points) { // [{x, y}] -> trend and a 95% prediction interval
  const n = points.length, mx = sum(points.map(p => p.x)) / n, my = sum(points.map(p => p.y)) / n;
  const sxx = sum(points.map(p => (p.x - mx) ** 2)), slope = sum(points.map(p => (p.x - mx) * (p.y - my))) / sxx;
  const at = x => my + slope * (x - mx);
  const sse = sum(points.map(p => (p.y - at(p.x)) ** 2)), sst = sum(points.map(p => (p.y - my) ** 2));
  const t = { 1: 12.706, 2: 4.303, 3: 3.182, 4: 2.776, 5: 2.571, 6: 2.447, 7: 2.365, 8: 2.306 }[n - 2] ?? 2.1;
  const se = Math.sqrt(sse / (n - 2));
  return { n, slope, mean: my, centre: mx, r2: 1 - sse / sst, at, half: x => t * se * Math.sqrt(1 + 1 / n + (x - mx) ** 2 / sxx) };
}
export function fullYears(monthly) { // { 'YYYY-MM': v } -> { YYYY: total } for complete years only
  const by = {};
  for (const [m, v] of Object.entries(monthly)) (by[m.slice(0, 4)] ??= []).push(v);
  return Object.fromEntries(Object.entries(by).filter(([, v]) => v.length === 12).map(([y, v]) => [y, sum(v)]));
}
export function ytd(monthly, latest) { return sum(Object.entries(monthly).filter(([m]) => m.slice(0, 4) === latest.slice(0, 4) && m <= latest).map(([, v]) => v)); }
export function hhi(values) { const t = sum(values); return t ? Math.round(sum(values.map(v => (v / t * 100) ** 2))) : null; }
const pts = p => Object.fromEntries((p || []).map(x => [x.t, x.v]));
const change = p => { if (!p?.length) return null; const last = p.at(-1), ago = pts(p)[shiftYear(last.t, -1)]; return ago ? { t: last.t, v: last.v, yoy: yoy(last.v, ago) } : { t: last.t, v: last.v, yoy: null }; };

export function buildModel(live = {}) {
  const d = Object.fromEntries(Object.entries(live).filter(([, r]) => r?.data).map(([k, r]) => [k, r.data]));
  const c = d.census, fred = d.fred?.series || {}, bls = d.bls?.series || {};
  const model = { asOf: B.AS_OF, sector: B.sector, companies: B.companies, regulators: B.regulators, repairs: [], assumptions: B.assumptions };

  // 1. State trade history. Order of preference: Census, FRED, the file.
  const hist = Object.fromEntries(B.tradeHistory.map(r => [r.year, { ...r, src: 'file' }]));
  const months = { exports: c?.exports.total || (fred.gaExports && scale(pts(fred.gaExports.points), 1e6)), imports: c?.imports.total || (fred.gaImports && scale(pts(fred.gaImports.points), 1e6)) };
  if (months.exports && months.imports) {
    const e = fullYears(months.exports), i = fullYears(months.imports);
    for (const y of Object.keys(e)) if (i[y] && +y >= 2014) hist[y] = { year: +y, exports: e[y] / 1e9, imports: i[y] / 1e9, src: c ? 'census' : 'fred' };
  }
  model.history = Object.values(hist).sort((a, b) => a.year - b.year).map(r => ({ ...r, total: r.exports + r.imports, balance: r.exports - r.imports }));

  // 2. Current-year pace for state totals.
  if (months.exports && months.imports) {
    const latest = [Object.keys(months.exports).sort().at(-1), Object.keys(months.imports).sort().at(-1)].sort()[0];
    model.pace = { latest, src: c ? 'census' : 'fred' };
    for (const f of ['exports', 'imports']) { const now = ytd(months[f], latest), ago = ytd(months[f], shiftYear(latest, -1)); model.pace[f] = { ytd: now / 1e9, yoy: yoy(now, ago) }; }
  }

  // 3. Chemical chapters: state-wide when Census is live, otherwise the file's Savannah figures.
  if (c) {
    model.chapters = { src: 'census', latest: c.asOf, label: `Georgia, year to date through ${c.asOf}`, unit: 'billions', rows: B.chapters.map(ch => {
      const r = { hs: ch.hs, name: ch.name, players: ch.players };
      for (const f of ['exports', 'imports']) { const m = c[f].chapters[ch.hs] || {}, now = ytd(m, c.asOf); r[f] = now / 1e9; r[`${f}Yoy`] = yoy(now, ytd(m, shiftYear(c.asOf, -1))); r[`${f}Port`] = (c[f].port.find(p => p.hs === ch.hs)?.value || 0) / 1e9; }
      return r;
    }) };
    model.monthly = Object.fromEntries(['exports', 'imports'].map(f => [f, Object.fromEntries(Object.entries(c[f].chapters).map(([h, m]) => [h, m]))]));
    model.partners = { src: 'census', latest: c.asOf, exports: c.exports.partners, imports: c.imports.partners };
    model.products = { latest: c.asOf, exports: c.exports.products, imports: c.imports.products };
    model.naics = Object.fromEntries(['exports', 'imports'].map(f => [f, { years: scale(fullYears(c[f].naics), 1e-9), ytd: ytd(c[f].naics, c.asOf) / 1e9, yoy: yoy(ytd(c[f].naics, c.asOf), ytd(c[f].naics, shiftYear(c.asOf, -1))) }]));
  } else {
    model.chapters = { src: 'file', label: 'Port of Savannah, 2025', unit: 'billions', cutoff: B.cutoff, rows: B.chapters };
    model.partners = { src: 'file', ...B.partners };
  }

  // 4. Prices, gas, jobs.
  const gas = d.eia?.gas || fred.gas?.points;
  model.series = { gas: gas && { name: 'Henry Hub spot, $/MMBtu', points: gas, outlook: d.eia?.outlook || [], src: d.eia ? 'eia' : 'fred' } };
  for (const [k, s] of Object.entries(bls)) model.series[k] = { ...s, src: 'bls' };
  if (fred.chemGdp) model.series.chemGdp = { name: 'Georgia chemical manufacturing GDP, $ millions', points: fred.chemGdp.points, src: 'fred' };

  // 5. Regulation, compliance, peers.
  model.register = d.register || null;
  model.echo = d.echo || null;
  model.peers = d.sec ? { src: 'sec', rows: d.sec.companies.map(p => { const y = p.years.at(-1), prev = p.years.at(-2); return { name: p.name, year: y.end, revenue: y.revenue / 1e9, growth: prev && yoy(y.revenue, prev.revenue), margin: y.operating == null ? null : y.operating / y.revenue * 100, measure: y.measure }; }) }
    : { src: 'file', rows: B.peers.filter(p => p.baseline).map(p => ({ name: p.name, year: '2025', revenue: p.baseline.revenue, growth: null, margin: p.baseline.operating / p.baseline.revenue * 100, measure: 'operating' })) };
  model.companies = B.companies.map(co => ({ ...co, plants: d.echo && co.echo ? d.echo.facilities.filter(f => new RegExp(`\\b${co.echo}\\b`, 'i').test(f.name)) : null }));

  // 6. Factor ratings with live signals.
  const sig = signals(model, c, gas);
  model.factors = B.factors.map(f => { const s = sig[f.id]; const r = rateFactor({ ...f, signal: s?.signal }); return { ...f, signal: s || null, ...r, levelName: LEVELS[r.level] }; }).sort((a, b) => b.score - a.score);

  // 7. Outlook inputs; the browser applies the user's own assumptions on top.
  const last5 = model.history.slice(-5), fit = ols(last5.map(r => ({ x: r.year, y: r.exports })));
  const base = last5.at(-1).year, chem = model.naics?.exports.years[base];
  model.outlook = { baseYear: base, fitYears: last5.map(r => r.year), slope: fit.slope, r2: fit.r2, share: chem ? chem / last5.at(-1).exports : B.chemicalShare, shareSrc: chem ? 'census' : 'file', chemBase: chem || last5.at(-1).exports * B.chemicalShare,
    years: [1, 2, 3].map(k => ({ year: base + k, exports: fit.at(base + k), half: fit.half(base + k) })) };

  if (model.pace && +model.pace.latest.slice(0, 4) === base + 1 && model.pace.exports.yoy != null) model.outlook.pace = { year: base + 1, latest: model.pace.latest, exports: last5.at(-1).exports * (1 + model.pace.exports.yoy / 100) };

  // 8. What was missing from the file, updated with what the live pulls have since filled.
  const nx = model.naics?.exports.years || {}, ny = Object.keys(nx).at(-1), by = { NAICS: ny ? `$${(nx[ny] + (model.naics.imports.years[ny] || 0)).toFixed(2)}B two-way, ${ny}` : null };
  model.repairs = B.repairs.map(r => r.how === 'live' && c ? { ...r, restored: r.where.startsWith('NAICS') ? by.NAICS : `Filled for every chapter, through ${c.asOf}`, filled: true } : r);
  if (fred.chemGdp) { const g = fred.chemGdp.points.at(-1); model.sector = [...B.sector, { label: 'Chemical GDP', value: `$${(g.v / 1000).toFixed(2)}B`, note: `Live official figure for ${g.t.slice(0, 4)}; narrower than Lightcast’s estimate`, source: 'BEA via FRED' }]; }
  return model;
}
const scale = (o, k) => Object.fromEntries(Object.entries(o).map(([a, v]) => [a, v * k]));
const clamp = x => Math.max(-1, Math.min(1, x));

function signals(m, c, gas) {
  const s = {};
  const g = change(gas);
  if (g?.yoy != null) s.gas = { signal: clamp(g.yoy / 50), text: `Henry Hub at $${g.v.toFixed(2)} in ${g.t}, ${pct(g.yoy)} on the year` };
  const xp = change(m.series.exportPrice?.points);
  if (xp?.yoy != null) s.overcapacity = { signal: clamp(-xp.yoy / 10), text: `Chemical export prices ${pct(xp.yoy)} on the year to ${xp.t}` };
  if (c) {
    const imp = c.imports.partners.filter(p => p.hs === '28' || p.hs === '29' || p.hs === '38' || p.hs === '39');
    const by = {}; for (const p of imp) by[p.name] = (by[p.name] || 0) + p.value;
    const share = ((by.China || 0) + (by.India || 0)) / sum(Object.values(by)) * 100;
    if (Number.isFinite(share)) s.tariffs = { signal: clamp((share - 25) / 25), text: `China and India supply ${share.toFixed(0)}% of Georgia's inorganic, organic, specialty and plastics imports (year to ${c.asOf})` };
  }
  if (m.register && !s.tariffs) {
    const cut = new Date(Date.now() - 90 * 864e5).toISOString().slice(0, 10), n = m.register.docs.filter(d => d.agency === 'ustr' && d.date >= cut && /section 301/i.test(`${d.title} ${d.abstract}`)).length;
    s.tariffs = { signal: clamp(n / 5), text: `${n} Section 301 notice${n === 1 ? '' : 's'} from the Trade Representative in the last 90 days` };
  }
  if (m.register) {
    const cut = new Date(Date.now() - 90 * 864e5).toISOString().slice(0, 10);
    const recent = re => m.register.docs.filter(d => d.date >= cut && re.test(`${d.title} ${d.abstract}`));
    for (const [id, re] of [['pfas', /PFAS|perfluoro|polyfluoro/i], ['snur', /significant new use/i], ['air', /hazardous air pollutant|ethylene oxide|NESHAP|synthetic organic/i], ['safety', /process safety|risk management program|oxidizer/i]]) {
      const n = recent(re).length; s[id] = { signal: clamp(n / 6), text: n ? `${n} related Federal Register document${n > 1 ? 's' : ''} in the last 90 days` : 'No related Federal Register documents in the last 90 days' };
    }
  }
  return s;
}
export const pct = v => v == null ? 'n/a' : `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(1)}%`;
