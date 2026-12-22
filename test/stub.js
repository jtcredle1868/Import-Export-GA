// Stubbed agency replies in each API's documented shape. Values are invented; this checks plumbing only.
import assert from 'node:assert/strict';

export const reply = (body, status = 200) => ({ ok: status < 400, status, text: async () => typeof body === 'string' ? body : JSON.stringify(body) });

export function stub(url) {
  const u = new URL(url), q = u.searchParams, get = q.get('get')?.split(',') || [];
  if (u.host === 'api.census.gov') {
    assert.equal(q.get('key'), 'k'); assert.ok(q.get('time'));
    const code = u.pathname.includes('/exports/') ? 'E_COMMODITY' : 'I_COMMODITY', val = get.at(-1);
    const months = q.get('time').startsWith('from') ? Array.from({ length: 70 }, (_, i) => `${2021 + Math.floor(i / 12)}-${String(i % 12 + 1).padStart(2, '0')}`) : [q.get('time')];
    let list;
    if (u.pathname.endsWith('statenaics')) list = [{ NAICS: '325' }];
    else if (q.get('COMM_LVL') === 'HS6') list = [['290110', 'ACYCLIC HYDROCARBONS'], ['390210', 'POLYPROPYLENE'], ['870323', 'CARS']].map(([c, d]) => ({ [code]: c, [`${code}_SDESC`]: d }));
    else list = ['28', '29', '30', '31', '32', '33', '34', '38', '39', '40', '47', '87'].flatMap((c, n) => q.get('SUMMARY_LVL') === 'DET'
      ? [['5700', 'CHINA'], ['4280', 'GERMANY'], ['2010', 'MEXICO']].map(([k, name], i) => ({ [code]: c, CTY_CODE: k, CTY_NAME: name, m: 3 - i }))
      : [{ [code]: c, m: 1 + n / 4 }]);
    const head = [...get, ...[...new Set(q.keys())].filter(k => !['get', 'key'].includes(k) && !get.includes(k))];
    const cell = (h, r, t) => h === val ? String(2e7 * (r.m || 1) * (1 + (+t.slice(0, 4) - 2021) * 0.1)) : h === 'time' ? t : h === 'PORT_NAME' ? 'SAVANNAH, GA' : r[h] ?? q.get(h);
    return reply([head, ...months.flatMap(t => list.map(r => head.map(h => cell(h, r, t))))]);
  }
  if (u.host === 'api.eia.gov') return reply({ response: { data: u.pathname.includes('steo') ? [{ period: '2027-01', value: '3.1' }, { period: '2026-11', value: '3.0' }] : [{ period: '2026-11', value: '3.03' }, { period: '2025-11', value: '3.79' }] } });
  if (u.host === 'echodata.epa.gov') return reply({ Results: u.pathname.endsWith('get_facilities') ? { QueryID: '9', QueryRows: '2' } : { Facilities: [
    { RegistryID: '1', FacName: 'CHEMTALL INC', FacCity: 'RICEBORO', FacCounty: 'LIBERTY', FacTotalPenalties: '$1,200', FacComplianceStatus: 'No Violation' }, { RegistryID: '2', FacName: 'OTHER', FacCity: 'ATLANTA' }] } });
  if (u.host === 'data.sec.gov') {
    const usd = v => ({ units: { USD: [2024, 2025].map(y => ({ start: `${y}-01-01`, end: `${y}-12-31`, form: '10-K', filed: `${y + 1}-02-15`, val: v * y })) } });
    return reply({ facts: { 'us-gaap': { Revenues: usd(1e7), OperatingIncomeLoss: usd(1e6) } } });
  }
  throw new Error(`unexpected host ${u.host}`);
}
