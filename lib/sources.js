// Live data connectors. Each returns plain data; server.js handles storage and errors.
import { get } from './http.js';
import { chapters, regulators, peers } from './baseline.js';

const env = k => process.env[k] || '';
const HS = chapters.map(c => c.hs);
const START_YEAR = 2021;
const SAVANNAH = '1703';

// ---- helpers ---------------------------------------------------------------
export function rows(table) { // Census returns [[header], [row], ...]
  if (!Array.isArray(table) || table.length < 2) return [];
  const [h, ...r] = table;
  return r.map(x => Object.fromEntries(h.map((k, i) => [k, x[i]])));
}
export function csv(text) {
  return text.trim().split(/\r?\n/).slice(1).map(l => l.split(',')).filter(a => a[1] && a[1] !== '.' && Number.isFinite(+a[1])).map(([d, v]) => ({ t: d.slice(0, 7), v: +v }));
}
export function byMonth(list, codeKey, valKey) { // -> { code: { '2025-01': dollars } }
  const out = {};
  for (const r of list) {
    const t = r.time || `${r.YEAR}-${r.MONTH}`;
    (out[r[codeKey]] ??= {})[t] = (out[r[codeKey]]?.[t] || 0) + Number(r[valKey]);
  }
  return out;
}

const FLOWS = {
  exports: { hs: 'E_COMMODITY', desc: 'E_COMMODITY_SDESC', mo: 'ALL_VAL_MO', yr: 'ALL_VAL_YR' },
  imports: { hs: 'I_COMMODITY', desc: 'I_COMMODITY_SDESC', mo: 'GEN_VAL_MO', yr: 'GEN_VAL_YR' },
};
const census = (path, params) => {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) for (const x of [v].flat()) q.append(k, x);
  if (env('CENSUS_API_KEY')) q.append('key', env('CENSUS_API_KEY'));
  return get(`https://api.census.gov/data/timeseries/intltrade/${path}?${q}`, { timeout: 90000 }).then(rows);
};

// ---- sources ---------------------------------------------------------------
async function pullCensus() {
  const out = {};
  for (const [flow, v] of Object.entries(FLOWS)) {
    const monthly = await census(`${flow}/statehs`, { get: `${v.hs},${v.mo}`, STATE: 'GA', COMM_LVL: 'HS2', CTY_CODE: '-', time: `from ${START_YEAR}-01` });
    if (!monthly.length) throw new Error(`Census returned no ${flow} rows for Georgia`);
    const all = byMonth(monthly, v.hs, v.mo);
    const months = [...new Set(Object.values(all).flatMap(Object.keys))].sort();
    const total = Object.fromEntries(months.map(m => [m, Object.values(all).reduce((s, c) => s + (c[m] || 0), 0)]));
    const latest = months.at(-1);
    const naics = byMonth(await census(`${flow}/statenaics`, { get: `NAICS,${v.mo}`, STATE: 'GA', NAICS: '325', COMM_LVL: 'NA3', CTY_CODE: '-', time: `from ${START_YEAR}-01` }), 'NAICS', v.mo)['325'] || {};
    const partners = (await census(`${flow}/statehs`, { get: `CTY_CODE,CTY_NAME,${v.hs},${v.yr}`, STATE: 'GA', COMM_LVL: 'HS2', SUMMARY_LVL: 'DET', [v.hs]: HS, time: latest }))
      .filter(r => /^\d{4}$/.test(r.CTY_CODE)).map(r => ({ code: r.CTY_CODE, name: title(r.CTY_NAME), hs: r[v.hs], value: +r[v.yr] })).filter(r => r.value > 0 && HS.includes(r.hs));
    const products = (await census(`${flow}/statehs`, { get: `${v.hs},${v.desc},${v.yr}`, STATE: 'GA', COMM_LVL: 'HS6', CTY_CODE: '-', time: latest }))
      .filter(r => HS.includes(r[v.hs].slice(0, 2)) && +r[v.yr] > 0)
      .map(r => ({ code: r[v.hs], name: sentence(r[v.desc]), value: +r[v.yr] })).sort((a, b) => b.value - a.value);
    const port = (await census(`${flow}/porths`, { get: `PORT_NAME,${v.hs},${v.yr}`, PORT: SAVANNAH, COMM_LVL: 'HS2', CTY_CODE: '-', time: latest }))
      .filter(r => HS.includes(r[v.hs])).map(r => ({ hs: r[v.hs], value: +r[v.yr] }));
    out[flow] = { latest, months, total, chapters: Object.fromEntries(HS.map(h => [h, all[h] || {}])), naics, partners, products: products.slice(0, 400), port };
  }
  return { asOf: [out.exports.latest, out.imports.latest].sort()[0], ...out };
}
const title = s => String(s || '').toLowerCase().replace(/(^|[\s(.-])([a-z])/g, (_, a, b) => a + b.toUpperCase()).replace(/\b(Of|And|The)\b/g, w => w.toLowerCase());
const sentence = s => { const t = String(s || '').trim().toLowerCase(); return t.charAt(0).toUpperCase() + t.slice(1); };

const BLS = {
  EIUIY325: { fred: 'IY325', id: 'exportPrice', name: 'Export price index, chemicals (NAICS 325)' },
  EIUIZ325: { fred: 'IZ325', id: 'importPrice', name: 'Import price index, chemicals (NAICS 325)' },
  'PCU325---325---': { fred: 'PCU325325', id: 'ppi', name: 'Producer price index, chemical manufacturing' },
};
// BLS caps keyless requests per IP address. FRED republishes the same series, so use it as a backup.
async function pullBls() {
  try { return await pullBlsDirect(); } catch (e) {
    const series = {};
    for (const [code, m] of Object.entries(BLS)) { const points = csv(await fredCsv(m.fred)).filter(p => +p.t.slice(0, 4) >= new Date().getUTCFullYear() - 5); if (points.length) series[m.id] = { code, name: m.name, points }; }
    if (!Object.keys(series).length) throw e;
    return { asOf: Object.values(series).map(s => s.points.at(-1).t).sort().at(-1), series, warnings: [`Pulled through FRED because BLS declined: ${e.message.slice(0, 120)}`] };
  }
}
const fredCsv = id => get(`https://fred.stlouisfed.org/graph/fredgraph.csv?id=${id}`, { as: 'text' });
async function pullBlsDirect() {
  const key = env('BLS_API_KEY'), y = new Date().getUTCFullYear();
  const body = { seriesid: Object.keys(BLS), startyear: String(y - (key ? 9 : 5)), endyear: String(y), ...(key && { registrationkey: key }) };
  const r = await get(`https://api.bls.gov/publicAPI/${key ? 'v2' : 'v1'}/timeseries/data/`, { method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json' } });
  if (r.status !== 'REQUEST_SUCCEEDED') throw new Error(`BLS: ${[r.message].flat().join('; ') || r.status}`);
  const series = {}, missing = [];
  for (const s of r.Results.series) {
    const meta = BLS[s.seriesID];
    const pts = s.data.filter(d => /^M(0\d|1[0-2])$/.test(d.period) && Number.isFinite(+d.value)).map(d => ({ t: `${d.year}-${d.period.slice(1)}`, v: +d.value })).sort((a, b) => a.t.localeCompare(b.t));
    if (pts.length) series[meta.id] = { code: s.seriesID, name: meta.name, points: pts }; else missing.push(s.seriesID);
  }
  if (!Object.keys(series).length) throw new Error('BLS returned no observations');
  return { asOf: Object.values(series).map(s => s.points.at(-1).t).sort().at(-1), series, warnings: missing.map(m => `BLS returned no data for ${m}`) };
}

async function pullFred() {
  const ids = { EXPTOTGA: 'gaExports', IMPTOTGA: 'gaImports', MHHNGSP: 'gas', GACHEMMANNGSP: 'chemGdp' };
  const series = {}, warnings = [];
  for (const [id, name] of Object.entries(ids)) {
    try { const p = csv(await fredCsv(id)); if (p.length) series[name] = { code: id, points: p }; else warnings.push(`FRED returned no data for ${id}`); }
    catch (e) { warnings.push(`${id}: ${e.message}`); }
  }
  if (!Object.keys(series).length) throw new Error(warnings[0]);
  return { asOf: (series.gaExports || Object.values(series)[0]).points.at(-1).t, series, warnings };
}

async function pullEia() {
  const base = 'https://api.eia.gov/v2';
  const call = async (route, facet, id) => {
    const q = new URLSearchParams({ frequency: 'monthly', 'data[0]': 'value', [`facets[${facet}][]`]: id, 'sort[0][column]': 'period', 'sort[0][direction]': 'desc', length: '96', api_key: env('EIA_API_KEY') });
    const r = await get(`${base}/${route}/data/?${q}`);
    return (r.response?.data || []).filter(d => d.value != null).map(d => ({ t: d.period, v: +d.value })).reverse();
  };
  const [gas, outlook] = await Promise.all([call('natural-gas/pri/fut', 'series', 'RNGWHHD'), call('steo', 'seriesId', 'NGHHUUS')]);
  if (!gas.length) throw new Error('EIA returned no Henry Hub prices');
  return { asOf: gas.at(-1).t, gas, outlook: outlook.filter(p => p.t > gas.at(-1).t) };
}

const TERMS = {
  'environmental-protection-agency': 'chemical TSCA', 'occupational-safety-and-health-administration': 'chemical',
  'chemical-safety-and-hazard-investigation-board': '', 'trade-representative-office-of-united-states': 'section 301', 'u-s-customs-and-border-protection': '"additional duties"',
};
async function pullRegister() {
  const since = new Date(Date.now() - 730 * 864e5).toISOString().slice(0, 10);
  const docs = [], counts = {}, warnings = [];
  for (const { id, fr } of regulators.filter(r => r.fr)) {
    const q = new URLSearchParams({ per_page: '40', order: 'newest', 'conditions[publication_date][gte]': since });
    q.append('conditions[agencies][]', fr);
    if (TERMS[fr]) q.append('conditions[term]', TERMS[fr]);
    for (const f of ['title', 'type', 'abstract', 'publication_date', 'effective_on', 'comments_close_on', 'html_url', 'document_number', 'action']) q.append('fields[]', f);
    try {
      const r = await get(`https://www.federalregister.gov/api/v1/documents.json?${q}`);
      counts[id] = r.count || 0;
      for (const d of r.results || []) docs.push({ agency: id, title: d.title, type: d.type, action: d.action, abstract: (d.abstract || '').slice(0, 500), date: d.publication_date, effective: d.effective_on, comments: d.comments_close_on, url: d.html_url, id: d.document_number });
    } catch (e) { warnings.push(`${id}: ${e.message}`); }
  }
  if (!docs.length) throw new Error(warnings[0] || 'Federal Register returned no documents');
  const uniq = [...new Map(docs.map(d => [d.id, d])).values()].sort((a, b) => b.date.localeCompare(a.date));
  return { asOf: uniq[0].date, docs: uniq, counts, warnings };
}

const num = v => v == null || v === '' ? null : Number(String(v).replace(/[$,]/g, '')) || 0; // null = not reported, never shown as zero
async function pullEcho() {
  const base = 'https://echodata.epa.gov/echo/echo_rest_services';
  const first = (await get(`${base}.get_facilities?output=JSON&p_st=GA&p_ncs=325&p_act=Y&responseset=1000`))?.Results;
  if (!first?.QueryID) throw new Error(`ECHO: ${first?.Error?.ErrorMessage || 'no query id returned'}`);
  const page = (await get(`${base}.get_qid?output=JSON&qid=${encodeURIComponent(first.QueryID)}&pageno=1`))?.Results;
  const list = page?.Facilities || [];
  if (!list.length) throw new Error('ECHO returned no facilities');
  return {
    asOf: new Date().toISOString().slice(0, 10), total: num(first.QueryRows) || list.length,
    facilities: list.map(f => ({ id: f.RegistryID, name: f.FacName, city: title(f.FacCity), county: title(f.FacCounty), status: f.FacComplianceStatus || f.FacCurrCompliance || '', serious: f.FacSNCFlg === 'Y', quarters: num(f.FacQtrsWithNC), inspections: num(f.FacInspectionCount), actions: num(f.FacFormalActionCount), penalties: num(f.FacTotalPenalties) })),
  };
}

export function annualFacts(facts, tags) { // newest filing wins for each fiscal-year end
  const by = {};
  for (const tag of tags) for (const f of facts?.[tag]?.units?.USD || []) {
    if (!f.start || !/^10-K/.test(f.form)) continue;
    const days = (new Date(f.end) - new Date(f.start)) / 864e5;
    if (days < 350 || days > 380) continue;
    const cur = by[f.end];
    if (!cur || (cur.tag === tag && f.filed > cur.filed)) by[f.end] = { tag, filed: f.filed, v: f.val };
  }
  return by;
}
async function pullSec() {
  const out = [], warnings = [];
  for (const p of peers) {
    try {
      const f = (await get(`https://data.sec.gov/api/xbrl/companyfacts/CIK${p.cik}.json`, { headers: { 'user-agent': env('SEC_USER_AGENT') || 'ga-chem-trade/1.0' } })).facts['us-gaap'];
      const rev = annualFacts(f, ['RevenueFromContractWithCustomerExcludingAssessedTax', 'Revenues', 'SalesRevenueNet', 'RevenueFromContractWithCustomerIncludingAssessedTax']);
      const op = annualFacts(f, ['OperatingIncomeLoss', 'IncomeLossFromContinuingOperationsBeforeIncomeTaxesExtraordinaryItemsNoncontrollingInterest', 'IncomeLossFromContinuingOperationsBeforeIncomeTaxesMinorityInterestAndIncomeLossFromEquityMethodInvestments']);
      const years = Object.keys(rev).sort().slice(-5).map(e => ({ end: e, revenue: rev[e].v, operating: op[e]?.v ?? null, measure: op[e]?.tag === 'OperatingIncomeLoss' ? 'operating' : 'pre-tax' }));
      if (years.length) out.push({ name: p.name, years }); else warnings.push(`${p.name}: no annual revenue found`);
    } catch (e) { warnings.push(`${p.name}: ${e.message}`); }
    await new Promise(r => setTimeout(r, 150));
  }
  if (!out.length) throw new Error(warnings[0]);
  return { asOf: out.map(c => c.years.at(-1).end).sort().at(-1), companies: out, warnings };
}

const DAY = 864e5;
export const sources = {
  census: { name: 'Census international trade', gives: 'Georgia exports and imports by chemical chapter, product, partner country and Savannah port', every: 3 * DAY, pull: pullCensus, key: 'CENSUS_API_KEY', keyUrl: 'https://api.census.gov/data/key_signup.html', keyNeeded: true },
  fred: { name: 'FRED', gives: 'State trade totals, Henry Hub gas and Georgia chemical GDP', every: DAY, pull: pullFred },
  bls: { name: 'Bureau of Labor Statistics', gives: 'Chemical import, export and producer price indexes', every: 2 * DAY, pull: pullBls, key: 'BLS_API_KEY', keyUrl: 'https://data.bls.gov/registrationEngine/' },
  eia: { name: 'Energy Information Administration', gives: 'Henry Hub prices and the official forward outlook', every: DAY, pull: pullEia, key: 'EIA_API_KEY', keyUrl: 'https://www.eia.gov/opendata/register.php', keyNeeded: true },
  register: { name: 'Federal Register', gives: 'New rules, proposals and notices from the five federal agencies', every: DAY / 2, pull: pullRegister },
  echo: { name: 'EPA ECHO', gives: 'Compliance, inspections and penalties at Georgia chemical plants', every: 7 * DAY, pull: pullEcho },
  sec: { name: 'SEC EDGAR', gives: 'Annual revenue and margins for listed US peers', every: 7 * DAY, pull: pullSec, key: 'SEC_USER_AGENT', keyKind: 'a contact line', keyUrl: 'https://www.sec.gov/search-filings/edgar-search-assistance/accessing-edgar-data', keyNeeded: true },
};
