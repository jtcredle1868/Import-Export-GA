// Builds a report once as a list of blocks, then renders it as HTML, Markdown or CSV.
import { esc, line, bars } from './charts.js';
import { PRESETS, project, margin } from './scenario.js';
const B = v => v == null ? 'n/a' : `$${Math.abs(v) < 0.1 && v ? (v * 1000).toFixed(1) + 'M' : v.toFixed(2) + 'B'}`;
const P = v => v == null ? 'n/a' : `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(1)}%`;

export const SECTIONS = { summary: 'Summary', factors: 'Key factors', trade: 'Trade performance', partners: 'Partner countries', companies: 'Companies', regulators: 'Regulators and rules', outlook: 'Outlook and scenarios', data: 'Data sources and gaps' };
export const TYPES = {
  executive: { name: 'Executive brief', on: ['summary', 'factors', 'trade', 'outlook', 'data'], top: 5 },
  trade: { name: 'Trade performance', on: ['summary', 'trade', 'partners', 'outlook', 'data'], top: 3 },
  regulatory: { name: 'Regulatory risk', on: ['summary', 'factors', 'regulators', 'data'], top: 10, only: f => f.regulators.length > 0 },
  company: { name: 'Company landscape', on: ['summary', 'companies', 'factors', 'data'], top: 4 },
  full: { name: 'Full market assessment', on: Object.keys(SECTIONS), top: 10 },
};

export function build(m, sources, { type, on }) {
  const T = TYPES[type], last = m.history.at(-1), prev = m.history.at(-2), o = [];
  const h = t => o.push({ k: 'h', t }), h3 = t => o.push({ k: 'h3', t }), p = t => o.push({ k: 'p', t }), ul = items => o.push({ k: 'ul', items }), table = (name, head, rows) => o.push({ k: 'table', name, head, rows }), chart = html => o.push({ k: 'chart', html });
  const factors = m.factors.filter(T.only || (() => true)).slice(0, T.top), y = (a, b) => P((a / b - 1) * 100);
  if (on.includes('summary')) {
    h('Summary');
    const s = [`Georgia exported ${B(last.exports)} of goods in ${last.year} (${y(last.exports, prev.exports)}) and imported ${B(last.imports)} (${y(last.imports, prev.imports)}), a deficit of ${B(-last.balance)}.`];
    if (m.pace) s.push(`Through ${m.pace.latest}, exports are ${B(m.pace.exports.ytd)} (${P(m.pace.exports.yoy)}) and imports are ${B(m.pace.imports.ytd)} (${P(m.pace.imports.yoy)}) against the same months a year earlier.`);
    s.push(`Chemical manufacturing (NAICS 325) exports were about ${B(m.outlook.chemBase)} in ${m.outlook.baseYear}, ${(m.outlook.share * 100).toFixed(1)}% of state exports.`);
    s.push(`The highest-rated factors are ${factors.slice(0, 3).map(f => `${f.name.replace(/^([A-Z])(?=[a-z])/, c => c.toLowerCase())} (${f.levelName.toLowerCase()})`).join(', ')}.`);
    ul(s);
  }
  if (on.includes('factors')) {
    h('Key factors'); p('Ratings run from 0 to 4. They combine impact and likelihood, both analyst judgments, with a live signal where one exists.');
    table('Factor ratings', ['Factor', 'Type', 'Rating', 'Effect', 'Live signal'], factors.map(f => [f.name, f.kind, `${f.level} ${f.levelName}`, f.direction === 'support' ? 'Mostly supportive' : 'Mostly a risk', f.signal?.text || 'None']));
    for (const f of factors) { h3(f.name); p(f.summary); ul([...f.evidence, ...f.actions.map(a => `Suggested action: ${a}`)]); }
  }
  if (on.includes('trade')) {
    h('Trade performance');
    chart(line({ series: [{ name: 'Imports', color: 'var(--imports)', points: m.history.map(r => ({ x: r.year, y: r.imports })) }, { name: 'Exports', color: 'var(--exports)', points: m.history.map(r => ({ x: r.year, y: r.exports })) }], xs: m.history.map(r => r.year), fmt: v => `$${Math.round(v)}B`, label: 'Georgia goods trade by year' }));
    table('Georgia goods trade', ['Year', 'Exports', 'Imports', 'Total', 'Balance'], m.history.map(r => [r.year, B(r.exports), B(r.imports), B(r.total), `−${B(-r.balance)}`]));
    h3(`Chemical chapters. ${m.chapters.label}`);
    const live = m.chapters.src === 'census', miss = f => `below $${m.chapters.cutoff?.[f]}B`;
    table('Chemical chapters', ['HS', 'Chapter', 'Exports', ...(live ? ['Change'] : []), 'Imports', ...(live ? ['Change'] : [])], m.chapters.rows.map(r => [r.hs, r.name, r.exports == null ? miss('exports') : B(r.exports), ...(live ? [P(r.exportsYoy)] : []), r.imports == null ? miss('imports') : B(r.imports), ...(live ? [P(r.importsYoy)] : [])]));
    if (m.products) for (const f of ['exports', 'imports']) table(`Top ${f} by product, year to date through ${m.products.latest}`, ['HS 6', 'Product', 'Value'], m.products[f].slice(0, 10).map(r => [r.code, r.name, B(r.value / 1e9)]));
  }
  if (on.includes('partners')) {
    h('Partner countries');
    if (m.partners.src === 'census') for (const f of ['exports', 'imports']) { const r = rank(m.partners[f]); table(`Chemical ${f} by country, year to date through ${m.partners.latest}`, ['Country', 'Value', 'Share'], r.slice(0, 12).map(x => [x.name, B(x.value / 1e9), `${x.share.toFixed(1)}%`])); }
    else { p(m.partners.title); table('Partner countries', ['Country', '$ millions', 'Share'], m.partners.rows.map(r => [r.name, r.value.toFixed(1), `${(r.value / m.partners.total * 100).toFixed(1)}%`])); }
  }
  if (on.includes('companies')) {
    h('Companies');
    for (const c of m.companies.filter(c => c.tier === 1)) { h3(c.name); p(`${c.role}. ${c.site}. Parent: ${c.parent}. ${c.about}`); table(`${c.name} facts`, ['Measure', 'Value'], c.facts); ul(Object.entries(c.swot).map(([k, v]) => `${k}: ${v.join('; ')}.`)); }
    h3('Other Georgia chemical companies'); table('Other companies', ['Company', 'Business'], m.companies.filter(c => c.tier === 2).map(c => [c.name, c.about]));
    h3('Margins at listed US peers'); table('Peer margins', ['Company', 'Year', 'Revenue', 'Growth', 'Margin', 'Basis'], m.peers.rows.map(r => [r.name, r.year, B(r.revenue), P(r.growth), r.margin == null ? 'n/a' : `${r.margin.toFixed(1)}%`, r.measure]));
    if (m.echo) table('EPA record at Georgia chemical plants, highest penalties', ['Plant', 'City', 'Status', 'Penalties'], [...m.echo.facilities].sort((a, b) => b.penalties - a.penalties).slice(0, 12).map(f => [f.name, f.city, f.status || 'Not reported', f.penalties == null ? 'Not reported' : `$${f.penalties.toLocaleString('en-US')}`]));
  }
  if (on.includes('regulators')) {
    h('Regulators and rules');
    table('Regulators', ['Body', 'Level', 'Role', 'Current focus'], m.regulators.map(r => [r.name, r.level, r.role, r.now]));
    if (m.register) table('Latest Federal Register documents', ['Date', 'Agency', 'Type', 'Title', 'Comments close'], m.register.docs.slice(0, 20).map(d => [d.date, d.agency.toUpperCase(), d.type, d.title, d.comments || '']));
  }
  if (on.includes('outlook')) {
    h('Outlook and scenarios');
    p(`A straight-line trend fitted to ${m.outlook.fitYears[0]}–${m.outlook.fitYears.at(-1)} adds $${m.outlook.slope.toFixed(2)}B a year (R² ${m.outlook.r2.toFixed(3)}). With only five points the uncertainty is wide, so read these as planning cases.`);
    if (m.outlook.pace) p(`If growth through ${m.outlook.pace.latest} holds, state exports would end ${m.outlook.pace.year} near ${B(m.outlook.pace.exports)}, against ${B(m.outlook.years[0].exports)} on the trend.`);
    table('Total goods exports, trend', ['Year', 'Forecast', '95% range'], m.outlook.years.map(r => [r.year, B(r.exports), `${B(r.exports - r.half)} to ${B(r.exports + r.half)}`]));
    table('Chemical exports by scenario', ['Scenario', ...m.outlook.years.map(r => r.year), 'Margin from a 10% start'], Object.values(PRESETS).map(s => [s.name, ...project(m.outlook, s).map(r => B(r.value)), `${margin(10, s).toFixed(1)}%`]));
    ul(Object.values(PRESETS).map(s => `${s.name}: ${s.note}`));
  }
  if (on.includes('data')) {
    h('Data sources and gaps');
    table('Sources', ['Source', 'Status', 'Data through', 'Pulled'], sources.map(s => [s.name, s.state === 'live' ? 'Live' : s.state === 'stale' ? 'Last good pull' : 'Not connected; file values used', s.asOf || '', s.fetchedAt?.slice(0, 10) || '']));
    const open = m.repairs.filter(r => !r.restored);
    p(`The supplied file had ${m.repairs.length} damaged passages. ${m.repairs.length - open.length} are restored; ${open.length} remain: ${open.map(r => r.where).join('; ')}.`);
  }
  return { title: T.name, date: new Date().toLocaleDateString('en-US', { dateStyle: 'long' }), blocks: o };
}
export function rank(list) { const by = {}; for (const r of list) by[r.name] = (by[r.name] || 0) + r.value; const t = Object.values(by).reduce((a, b) => a + b, 0); return Object.entries(by).map(([name, value]) => ({ name, value, share: value / t * 100 })).sort((a, b) => b.value - a.value); }

export const html = r => `<h1>${esc(r.title)}</h1><p>Georgia chemical imports and exports. Prepared ${esc(r.date)}.</p>` + r.blocks.map(b => ({
  h: () => `<h2>${esc(b.t)}</h2>`, h3: () => `<h3>${esc(b.t)}</h3>`, p: () => `<p>${esc(b.t)}</p>`, ul: () => `<ul>${b.items.map(i => `<li>${esc(i)}</li>`).join('')}</ul>`, chart: () => b.html,
  table: () => `<div class="scroll"><table aria-label="${esc(b.name)}"><thead><tr>${b.head.map(x => `<th>${esc(x)}</th>`).join('')}</tr></thead><tbody>${b.rows.map(x => `<tr>${x.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`,
})[b.k]()).join('');
const cell = s => String(s ?? '').replace(/\|/g, '\\|').replace(/\s+/g, ' ');
export const markdown = r => `# ${r.title}\n\nGeorgia chemical imports and exports. Prepared ${r.date}.\n\n` + r.blocks.map(b => ({
  h: () => `## ${b.t}`, h3: () => `### ${b.t}`, p: () => b.t, ul: () => b.items.map(i => `- ${i}`).join('\n'), chart: () => null,
  table: () => `**${b.name}**\n\n| ${b.head.map(cell).join(' | ')} |\n|${b.head.map(() => '---').join('|')}|\n${b.rows.map(x => `| ${x.map(cell).join(' | ')} |`).join('\n')}`,
})[b.k]()).filter(Boolean).join('\n\n') + '\n';
// A leading apostrophe stops spreadsheets from running text that starts like a formula.
const q = v => { let s = String(v ?? ''); if (/^[=+@\t\r]/.test(s) && !/^\+[\d.]+%?$/.test(s)) s = `'${s}`; return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
export const csv = r => '\ufeff' + r.blocks.filter(b => b.k === 'table').map(b => [[b.name], b.head, ...b.rows].map(x => x.map(q).join(',')).join('\r\n')).join('\r\n\r\n') + '\r\n';
