import { esc, line, bars, bindTips } from './charts.js';
import { PRESETS, FIXED, project, margin } from './scenario.js';
import * as R from './report.js';
const $ = (s, r = document) => r.querySelector(s), main = $('#main');
const PAGES = { overview: 'Overview', trade: 'Trade', companies: 'Companies', regulators: 'Regulators', outlook: 'Outlook', reports: 'Reports', data: 'Data' };
const EX = 'var(--exports)', IM = 'var(--imports)';
let M, S; // model, sources
const ui = { factor: null, company: 'basf', reg: 'epa', scope: 'all', flow: 'imports', hs: 'all', agency: '', q: '', sc: { ...PRESETS.base, id: 'base' }, start: 10, fixed: { ...FIXED }, type: 'executive', on: null, plant: '' };

const big = v => v == null ? 'n/a' : Math.abs(v) >= 0.1 || v === 0 ? `$${v.toFixed(Math.abs(v) >= 10 ? 1 : 2)}B` : `$${(v * 1000).toFixed(1)}M`;
const pct = v => v == null ? 'n/a' : `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(1)}%`;
const money = v => v == null ? 'Not reported' : `$${v.toLocaleString('en-US')}`;
const day = d => d ? new Date(d.length === 10 ? `${d}T12:00:00` : d).toLocaleDateString('en-US', { dateStyle: 'medium' }) : '';
const month = t => t ? new Date(`${t}-15T12:00:00`).toLocaleDateString('en-US', { month: 'short', year: 'numeric' }) : '';
const safe = u => /^https:\/\//.test(u || '') ? esc(u) : '#';
const placard = (f, cls = '') => `<span class="placard l${f.level} ${cls}" aria-hidden="true"><b>${f.level}</b></span>`;
const src = id => S.find(s => s.id === id);
const SRC = { file: 'your file', census: 'Census', fred: 'FRED', bls: 'BLS', eia: 'EIA', sec: 'SEC filings' };
const table = (head, rows, tall) => `<div class="scroll ${tall ? 'tall' : ''}" ${tall ? 'tabindex="0"' : ''}><table><thead><tr>${head.map(h => `<th class="${h[0] === '#' ? 'n' : ''}">${esc(h.replace(/^#/, ''))}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map((c, i) => `<td class="${head[i][0] === '#' ? 'n' : ''}">${c?.raw ?? esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const withTable = (chart, head, rows) => `${chart}<details><summary>Show as a table</summary>${table(head, rows)}</details>`;
const connect = (id, what) => { const s = src(id); return `<div class="empty"><p><strong>${esc(what)}</strong></p><p>${s.keyMissing ? `This comes from ${esc(s.name)}, which needs ${esc(s.keyKind)}. <a href="${safe(s.keyUrl)}" target="_blank" rel="noopener">See how to get it</a>, add it to <code>.env</code> as <code>${esc(s.keyName)}</code>, then restart the app.` : s.error ? `The last pull from ${esc(s.name)} failed: ${esc(s.error)}` : `${esc(s.name)} has not been pulled yet.`}</p>${s.keyMissing ? '' : `<button class="btn small" data-refresh="${id}">Pull ${esc(s.name)} now</button>`}</div>`; };
// Draw charts at the width they will be shown, so text keeps its real size.
const wide = () => Math.max(300, Math.min(1240, innerWidth - (innerWidth > 860 ? 125 : 78))), half = () => Math.min(588, wide());
const head = (t, p) => `<div class="head"><h1>${esc(t)}</h1><p>${esc(p)}</p></div>`;
const opts = (list, cur) => list.map(([v, t]) => `<option value="${esc(v)}" ${String(v) === String(cur) ? 'selected' : ''}>${esc(t)}</option>`).join('');

function fresh() {
  const live = S.filter(s => s.state === 'live').length, stale = S.filter(s => s.state === 'stale').length, keys = S.filter(s => s.keyMissing).length, busy = S.some(s => s.running);
  $('#fresh').innerHTML = `<span class="tag ${live ? 'live' : stale ? 'stale' : ''}">${live} of ${S.length} sources live${stale ? `, ${stale} showing the last good pull` : ''}</span>${live < S.length ? `<span>${live + stale ? 'The rest use' : 'Showing'} figures from your file.${keys ? ` ${keys} still need${keys > 1 ? '' : 's'} setup.` : ''}</span>` : ''}<button class="btn small" data-refresh="" ${busy ? 'disabled' : ''}>${busy ? 'Refreshing…' : 'Refresh data'}</button><a href="#data">Source details</a>`;
}

const views = {
  overview() {
    const f = M.factors.find(x => x.id === ui.factor) || M.factors[0], l = M.history.at(-1), p = M.history.at(-2), regs = f.regulators.map(id => M.regulators.find(r => r.id === id)), hit = M.companies.filter(c => c.exposure?.includes(f.id));
    return head('What is moving Georgia’s chemical trade', 'Ten factors, rated from 0 to 4 on impact and likelihood and nudged by live data. Pick one to see the evidence.') +
    `<section class="split" aria-label="Key factors"><ul class="list">${M.factors.map(x => `<li><button data-set="factor" data-v="${x.id}" aria-pressed="${x === f}">${placard(x)}<span><b>${esc(x.name)}</b><small>${esc(x.levelName)}${x.direction === 'support' ? ', mostly supportive' : ''}</small></span></button></li>`).join('')}</ul>
    <div class="detail"><div class="dhead">${placard(f, 'big')}<div><h2>${esc(f.name)}</h2><p>${esc(f.kind)}. Rated ${esc(f.levelName.toLowerCase())}${f.fileRating ? `; your file says ${esc(f.fileRating.toLowerCase())}` : ''}. Impact ${f.impact}, likelihood ${f.likelihood}.</p></div></div>
    <p>${esc(f.summary)}</p>${f.signal ? `<p class="signal"><strong>Live signal:</strong> ${esc(f.signal.text)}. ${f.signal.signal > .1 ? 'This raises the rating.' : f.signal.signal < -.1 ? 'This lowers the rating.' : 'Little effect on the rating.'}</p>` : ''}
    <h3>Evidence</h3><ul>${f.evidence.map(e => `<li>${esc(e)}</li>`).join('')}</ul><h3>What to do</h3><ul>${f.actions.map(e => `<li>${esc(e)}</li>`).join('')}</ul>
    ${regs.length ? `<h3>Who sets the rules</h3><p>${regs.map(r => `<button class="link" data-go="regulators" data-set="reg" data-v="${r.id}">${esc(r.name)}</button>`).join(', ')}</p>` : ''}${hit.length ? `<h3>Most exposed companies</h3><p>${hit.map(c => `<button class="link" data-go="companies" data-set="company" data-v="${c.id}">${esc(c.name)}</button>`).join(', ')}</p>` : ''}</div></section>
    <section class="panel stats" aria-label="Headline figures">${[
      [`Exports, ${l.year}`, big(l.exports), `${pct((l.exports / p.exports - 1) * 100)} on ${p.year}`], [`Imports, ${l.year}`, big(l.imports), `${pct((l.imports / p.imports - 1) * 100)} on ${p.year}`],
      ...(M.pace ? [[`Exports so far, through ${month(M.pace.latest)}`, big(M.pace.exports.ytd), `${pct(M.pace.exports.yoy)} on the same months last year`]] : [['Trade deficit', big(-l.balance), 'Imports minus exports']]),
      [`Chemical exports, ${M.outlook.baseYear}`, big(M.outlook.chemBase), `${(M.outlook.share * 100).toFixed(1)}% of state exports, NAICS 325`],
    ].map(([a, b, c]) => `<div class="stat"><span>${esc(a)}</span><strong>${esc(b)}</strong><small>${esc(c)}</small></div>`).join('')}</section>
    <div class="cols"><section class="panel"><h2>Georgia goods trade</h2><p class="sub">All goods, $ billions a year. Latest year from ${SRC[l.src]}.</p>${history()}</section>
    <section class="panel"><h2>Georgia’s chemical industry</h2><p class="sub">Size and workforce, from your file</p>${table(['Measure', '#Value', 'Context'], M.sector.map(s => [s.label, s.value, s.note]))}</section></div>`;
  },
  trade() {
    const c = M.chapters, live = c.src === 'census', inScope = h => ui.scope === 'all' || +h <= (ui.scope === 'core' ? 38 : 40), rows = c.rows.filter(r => inScope(r.hs)), miss = f => `below $${c.cutoff?.[f]}B`;
    const some = live ? rows : rows.filter(r => r.exports != null || r.imports != null), rest = rows.filter(r => !some.includes(r));
    let out = head('Trade by chemical, country and product', live ? `Statewide Census data through ${month(c.latest)}, compared with the same months a year earlier.` : 'Port of Savannah figures from your file. Connect Census to see every chapter statewide.') +
    `<div class="ctl"><label>Goods to include<select data-ui="scope">${opts([['core', 'Chemicals only (HS 28–38)'], ['plastics', 'Chemicals, plastics and rubber'], ['all', 'All, including wood pulp']], ui.scope)}</select></label><button class="btn" data-act="csv-trade">Download table (CSV)</button></div>
    <section class="panel"><h2>Exports and imports by chapter</h2><p class="sub">${esc(c.label)}, $ billions</p>${withTable(bars({ rows: some.map(r => ({ name: `${r.hs} ${r.name}`, values: [r.exports, r.imports], missing: [miss('exports'), miss('imports')], note: r.players })), series: [{ name: 'Exports', color: EX }, { name: 'Imports', color: IM }], fmt: big, label: 'Exports and imports by chemical chapter', left: 220, W: wide() }),
      ['HS', 'Chapter', '#Exports', ...(live ? ['#Change'] : []), '#Imports', ...(live ? ['#Change'] : []), 'Companies'], rows.map(r => [r.hs, r.name, r.exports == null ? miss('exports') : big(r.exports), ...(live ? [pct(r.exportsYoy)] : []), r.imports == null ? miss('imports') : big(r.imports), ...(live ? [pct(r.importsYoy)] : []), r.players]))}
    ${rest.length ? `<p class="sub">Your file gives no values for HS ${rest.map(r => r.hs).join(', ')}, only that each falls below Savannah’s top ten.</p>` : ''}</section>`;
    const ctl = `<div class="ctl"><label>Direction<select data-ui="flow">${opts([['imports', 'Imports'], ['exports', 'Exports']], ui.flow)}</select></label><label>Chapter<select data-ui="hs">${opts([['all', 'All in scope'], ...c.rows.filter(r => inScope(r.hs)).map(r => [r.hs, `${r.hs} ${r.name}`])], ui.hs)}</select></label></div>`;
    if (live) {
      const pick = h => ui.hs === 'all' ? inScope(h) : h === ui.hs, r = R.rank(M.partners[ui.flow].filter(x => pick(x.hs))), prod = M.products[ui.flow].filter(x => pick(x.code.slice(0, 2)));
      const mon = {}; for (const [h, m] of Object.entries(M.monthly[ui.flow])) if (pick(h)) for (const [t, v] of Object.entries(m)) mon[t] = (mon[t] || 0) + v / 1e9;
      const xs = Object.keys(mon).sort(), china = r.find(x => x.name === 'China'), conc = Math.round(r.reduce((s, x) => s + x.share ** 2, 0));
      out += ctl + `<div class="cols"><section class="panel"><h2>Partner countries</h2><p class="sub">${ui.flow === 'imports' ? 'Imports' : 'Exports'}, year to date. ${china ? `China’s share is ${china.share.toFixed(1)}%. ` : ''}${r.length ? `Concentration index ${conc.toLocaleString('en-US')}, ${conc > 1800 ? 'high' : conc > 1000 ? 'moderate' : 'low'}.` : ''}</p>${r.length ? withTable(bars({ rows: r.slice(0, 10).map(x => ({ name: x.name, values: [x.value / 1e9], note: `${x.share.toFixed(1)}% of the total` })), series: [{ name: 'Value', color: ui.flow === 'imports' ? IM : EX }], fmt: big, label: 'Top partner countries', left: 150, W: half() }), ['Country', '#Value', '#Share'], r.slice(0, 25).map(x => [x.name, big(x.value / 1e9), `${x.share.toFixed(1)}%`])) : '<p>No trade recorded for this selection.</p>'}</section>
      <section class="panel"><h2>Monthly trend</h2><p class="sub">$ billions a month</p>${line({ series: [{ name: ui.flow === 'imports' ? 'Imports' : 'Exports', color: ui.flow === 'imports' ? IM : EX, points: xs.map(x => ({ x: month(x), y: mon[x] })) }], xs: xs.map(month), fmt: big, every: 12, label: 'Monthly value', W: half() })}</section></div>
      <section class="panel"><h2>Products at 6-digit detail</h2><p class="sub">Largest ${Math.min(50, prod.length)} by value, year to date</p>${table(['HS 6', 'Product', '#Value'], prod.slice(0, 50).map(x => [x.code, x.name, big(x.value / 1e9)]), true)}</section>`;
    } else out += `<div class="cols"><section class="panel"><h2>Partner countries</h2><p class="sub">${esc(M.partners.title)}, $ millions</p>${withTable(bars({ rows: M.partners.rows.map(r => ({ name: r.name, values: [r.value], note: `${(r.value / M.partners.total * 100).toFixed(1)}% of the lane${r.how ? '. Rebuilt from damaged text' : ''}` })), series: [{ name: 'Exports plus imports', color: EX }], fmt: v => `$${v.toFixed(1)}M`, label: 'Partner countries for organic chemicals', left: 120, W: half() }), ['Country', '#$ millions', '#Share'], M.partners.rows.map(r => [r.name, r.value.toFixed(1), `${(r.value / M.partners.total * 100).toFixed(1)}%`]))}</section><section class="panel"><h2>Monthly, product and country detail</h2>${connect('census', 'Every chemical chapter, 6-digit product and partner country for Georgia, updated monthly')}</section></div>`;
    const price = ['exportPrice', 'importPrice'].map(k => M.series[k]).filter(Boolean), gas = M.series.gas;
    out += `<div class="cols"><section class="panel"><h2>Chemical trade prices</h2><p class="sub">Each index set to 100 at the start of the period shown</p>${price.length ? (() => { const xs = [...new Set(price.flatMap(s => s.points.map(p => p.t)))].sort(), t0 = xs.find(x => price.every(s => s.points.some(p => p.t === x))); return line({ series: price.map((s, i) => { const b = s.points.find(p => p.t === t0).v; return { name: i || s.code === 'EIUIZ325' ? 'Import prices' : 'Export prices', color: s.code === 'EIUIZ325' ? IM : EX, points: s.points.map(p => ({ x: month(p.t), y: p.v / b * 100 })) }; }), xs: xs.map(month), fmt: v => v.toFixed(0), zero: false, every: 12, label: 'Chemical price indexes', W: half() }); })() : connect('bls', 'Monthly import and export price indexes for chemicals')}</section>
    <section class="panel"><h2>Henry Hub natural gas</h2><p class="sub">$ per million Btu${gas?.outlook.length ? ', with the EIA outlook' : ''}. Your file expects $3.42 in 2026 and $2.91 in 2027.</p>${gas ? (() => { const a = gas.points.slice(-60), all = [...a, ...gas.outlook]; return line({ series: [{ name: 'Price', color: EX, points: all.map(p => ({ x: month(p.t), y: p.v })) }], xs: all.map(p => month(p.t)), fmt: v => `$${v.toFixed(2)}`, every: 12, split: gas.outlook.length ? month(a.at(-1).t) : undefined, label: 'Henry Hub gas price', W: half() }); })() : connect('fred', 'Monthly gas price history')}</section></div>`;
    return out;
  },
  companies() {
    const c = M.companies.find(x => x.id === ui.company) || M.companies[0], e = M.echo;
    const plants = e?.facilities.filter(f => !ui.plant || `${f.name} ${f.city} ${f.county}`.toLowerCase().includes(ui.plant.toLowerCase())) || [];
    return head('Who trades and makes chemicals in Georgia', 'Five anchors and twelve other companies, with exposure, compliance records and margins at listed peers.') +
    `<section class="split"><ul class="list">${M.companies.filter(x => x.tier === 1).map(x => `<li><button class="plain" data-set="company" data-v="${x.id}" aria-pressed="${x === c}"><b>${esc(x.name)}</b><small>${esc(x.role)}, ${esc(x.site)}</small></button></li>`).join('')}</ul>
    <div class="detail"><div class="dhead"><div><h2>${esc(c.name)}</h2><p>${esc(c.role)}. ${esc(c.site)}. Parent: ${esc(c.parent)}.</p></div></div><p>${esc(c.about)}</p><dl class="facts">${c.facts.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl><p class="sub">Source: ${esc(c.source)}</p>
    <h3>Exposed to</h3><p>${c.exposure.map(id => { const f = M.factors.find(x => x.id === id); return `<button class="link" data-go="overview" data-set="factor" data-v="${id}">${esc(f.name)}</button> (${esc(f.levelName.toLowerCase())})`; }).join(', ')}</p>
    <div class="swot">${Object.entries(c.swot).map(([k, v]) => `<div><h3>${k}</h3><ul>${v.map(i => `<li>${esc(i)}</li>`).join('')}</ul></div>`).join('')}</div>
    ${c.plants ? `<h3>EPA record</h3>${c.plants.length ? table(['Plant', 'City', 'Status', '#Penalties'], c.plants.map(f => [f.name, f.city, f.status || 'Not reported', money(f.penalties)])) : '<p>No plant matched by name in EPA’s list. It may be registered under another name.</p>'}` : ''}</div></section>
    <div class="cols"><section class="panel"><h2>Margins at listed US peers</h2><p class="sub">Percent of revenue, latest fiscal year from ${SRC[M.peers.src]}. Georgia’s anchors are private or listed abroad.</p>${withTable(bars({ rows: M.peers.rows.map(r => ({ name: r.name, values: [r.margin == null ? null : Math.max(0, r.margin)], missing: ['not reported'], note: `${r.measure} margin ${r.margin?.toFixed(1)}%, year ${r.year}` })), series: [{ name: 'Margin', color: EX }], fmt: v => `${v.toFixed(1)}%`, label: 'Peer margins', left: 150, W: half() }), ['Company', 'Year', '#Revenue', '#Growth', '#Margin', 'Basis'], M.peers.rows.map(r => [r.name, r.year, big(r.revenue), pct(r.growth), r.margin == null ? 'n/a' : `${r.margin.toFixed(1)}%`, r.measure]))}</section>
    <section class="panel"><h2>Other companies to know</h2>${table(['Company', 'Business'], M.companies.filter(x => x.tier === 2).map(x => [x.name, x.about]))}</section></div>
    <section class="panel"><h2>Compliance at Georgia chemical plants</h2>${e ? `<p class="sub">${e.total} active facilities in EPA’s chemical manufacturing list, highest penalties first</p><div class="ctl"><label>Find a plant or city<input type="search" data-ui="plant" value="${esc(ui.plant)}"></label></div>${table(['Plant', 'City', 'County', 'Status', '#Quarters in violation', '#Inspections', '#Penalties'], [...plants].sort((a, b) => b.penalties - a.penalties).slice(0, 100).map(f => [f.name, f.city, f.county, f.status || 'Not reported', f.quarters ?? 'n/a', f.inspections ?? 'n/a', money(f.penalties)]), true)}` : connect('echo', 'Inspection, violation and penalty history for each plant')}</section>`;
  },
  regulators() {
    const r = M.regulators.find(x => x.id === ui.reg) || M.regulators[0], reg = M.register, today = new Date().toISOString().slice(0, 10), docs = reg?.docs.filter(d => (!ui.agency || d.agency === ui.agency) && (!ui.q || `${d.title} ${d.abstract}`.toLowerCase().includes(ui.q.toLowerCase()))) || [], open = reg?.docs.filter(d => d.comments && d.comments >= today).sort((a, b) => a.comments.localeCompare(b.comments)) || [];
    const li = d => `<li><a href="${safe(d.url)}" target="_blank" rel="noopener">${esc(d.title)}</a><small>${day(d.date)}. ${esc(d.agency.toUpperCase())}, ${esc(d.type.toLowerCase())}${d.effective ? `. Effective ${day(d.effective)}` : ''}${d.comments ? `. Comments close ${day(d.comments)}` : ''}</small></li>`;
    return head('Who regulates the market', 'What each body controls, what it is doing now, and its latest published rules.') +
    `<section class="split"><ul class="list">${M.regulators.map(x => `<li><button class="plain" data-set="reg" data-v="${x.id}" aria-pressed="${x === r}"><b>${esc(x.name)}</b><small>${esc(x.level)}</small></button></li>`).join('')}</ul>
    <div class="detail"><div class="dhead"><div><h2>${esc(r.name)}</h2><p>${esc(r.level)}. <a href="${safe(r.url)}" target="_blank" rel="noopener">Official site</a></p></div></div><p>${esc(r.role)}</p><h3>Current focus</h3><p>${esc(r.now)}</p><h3>Factors it drives</h3><ul>${M.factors.filter(f => f.regulators.includes(r.id)).map(f => `<li><button class="link" data-go="overview" data-set="factor" data-v="${f.id}">${esc(f.name)}</button> (${esc(f.levelName.toLowerCase())})</li>`).join('')}</ul>
    ${r.fr && reg ? `<h3>Latest documents</h3><ul class="docs">${reg.docs.filter(d => d.agency === r.id).slice(0, 4).map(li).join('') || '<li>None in the last two years.</li>'}</ul>` : ''}</div></section>
    ${reg && open.length ? `<section class="panel"><h2>Open for comment</h2><p class="sub">Soonest deadline first</p><ul class="docs">${open.slice(0, 8).map(li).join('')}</ul></section>` : ''}
    <section class="panel"><h2>Rules and notices</h2>${reg ? `<p class="sub">Federal Register, last two years, matched on chemical and trade terms</p><div class="ctl"><label>Agency<select data-ui="agency">${opts([['', 'All agencies'], ...M.regulators.filter(x => x.fr).map(x => [x.id, x.name])], ui.agency)}</select></label><label>Search<input type="search" data-ui="q" placeholder="e.g. PFAS" value="${esc(ui.q)}"></label></div><ul class="docs">${docs.slice(0, 40).map(li).join('') || '<li>Nothing matches. Try a broader term.</li>'}</ul>` : connect('register', 'New rules, proposals and comment deadlines from five federal agencies')}</section>`;
  },
  outlook() {
    const s = ui.sc, o = M.outlook, r = project(o, s), end = r.at(-1), m0 = margin(ui.start, s, ui.fixed), hist = o.fitYears.map(y => ({ x: y, y: M.history.find(h => h.year === y).exports * o.share }));
    const nx = M.naics?.exports.years; if (nx) for (const h of hist) if (nx[h.x]) h.y = nx[h.x];
    const slider = (k, t, min, max, step, u, v = s[k]) => `<label><span>${t}<output>${v > 0 && min < 0 ? '+' : ''}${u === 'B' ? `$${v}B` : v + u}</output></span><input type="range" data-sc="${k}" min="${min}" max="${max}" step="${step}" value="${v}" aria-label="${t}"></label>`;
    return head('Where chemical exports could go', `A trend fitted to ${o.fitYears[0]}–${o.fitYears.at(-1)}, plus the shocks you choose. These are planning cases, not predictions.`) +
    `<div class="builder"><section class="panel"><h2>Assumptions</h2><div class="sliders" style="margin-top:.9rem"><label>Start from<select data-act="preset">${opts([...Object.entries(PRESETS).map(([k, v]) => [k, v.name]), ...(s.id === 'custom' ? [['custom', 'Your own mix']] : [])], s.id)}</select></label><p class="sub" style="margin:0">${esc(s.note)}</p>
    ${slider('volume', `Export volume by ${end.year}`, -30, 30, 1, '%')}${slider('price', `Export prices by ${end.year}`, -20, 20, .1, '%')}${slider('extra', `New EV demand by ${end.year}`, 0, 1, .05, 'B')}${slider('duty', 'Extra duty on inputs', 0, 50, 1, '%')}${slider('compliance', 'Compliance cost, share of sales', 0, 3, .1, '%')}<h3>Margin model</h3>${slider('start', 'Starting margin', 0, 30, .1, '%', ui.start)}${slider('inputShare', 'Imported inputs, share of sales', 0, 50, 1, '%', ui.fixed.inputShare)}${slider('passThrough', 'Duty passed to customers', 0, 100, 5, '%', ui.fixed.passThrough)}</div></section>
    <div><section class="panel stats"><div class="stat"><span>Chemical exports, ${end.year}</span><strong>${big(end.value)}</strong><small>${pct((end.value / end.trend - 1) * 100)} against trend</small></div><div class="stat"><span>Growth from ${o.baseYear}</span><strong>${pct((end.value / o.chemBase - 1) * 100)}</strong><small>From ${big(o.chemBase)}</small></div><div class="stat"><span>Margin after shocks</span><strong>${m0.toFixed(1)}%</strong><small>From ${ui.start}%. BASF earned 2.7% in 2025.</small></div></section>
    <section class="panel"><h2>Chemical exports by scenario</h2><p class="sub">$ billions, NAICS 325. ${o.shareSrc === 'file' ? 'History is estimated as 7.13% of state exports, the share implied by your file.' : 'History from Census.'} The shaded band is the trend’s 95% range.</p>${withTable(line({ series: [{ name: 'Your scenario', color: EX, points: [...hist, ...r.map(x => ({ x: x.year, y: x.value }))] }, { name: 'Trend', color: 'var(--ink2)', points: [{ x: o.baseYear, y: hist.at(-1).y }, ...r.map(x => ({ x: x.year, y: x.trend }))] }], band: [{ x: o.baseYear, lo: hist.at(-1).y, hi: hist.at(-1).y }, ...r.map(x => ({ x: x.year, lo: x.trend - x.half, hi: x.trend + x.half }))], xs: [...o.fitYears, ...r.map(x => x.year)], fmt: big, every: 1, split: o.baseYear, label: 'Chemical export scenarios', W: Math.min(900, wide()), H: 320 }), ['Year', '#Your scenario', '#Trend', '#95% range', '#All state exports, trend'], r.map((x, i) => [x.year, big(x.value), big(x.trend), `${big(x.trend - x.half)} to ${big(x.trend + x.half)}`, big(o.years[i].exports)]))}</section>
    <section class="panel"><h2>How it works</h2>${o.pace ? `<p class="signal"><strong>Check against this year:</strong> if growth through ${month(o.pace.latest)} holds, all state exports would end ${o.pace.year} near ${big(o.pace.exports)}. The trend says ${big(o.years[0].exports)}${o.pace.exports > o.years[0].exports * 1.02 ? ', so it may be running low' : o.pace.exports < o.years[0].exports * .98 ? ', so it may be running high' : ''}.</p>` : ''}<p>The trend adds $${o.slope.toFixed(2)}B a year to state exports (R² ${o.r2.toFixed(3)}). Five points make a weak basis for a forecast, which is why the band is wide. Shocks build evenly and reach full size in ${end.year}. When a new full year of data arrives, the trend refits itself.</p><p>Margin loss is the extra duty × imported inputs’ share of sales × the part not passed on, plus compliance cost. Those inputs are your assumptions; no public source gives them for Georgia.</p></section></div></div>`;
  },
  reports() {
    ui.on ??= [...R.TYPES[ui.type].on]; const r = R.build(M, S, ui);
    return head('Build a report', 'Choose a type, adjust the sections, then print to PDF or download. Figures are whatever the app holds right now.') +
    `<div class="builder"><section class="panel controls"><label>Report type<select data-ui="type">${opts(Object.entries(R.TYPES).map(([k, v]) => [k, v.name]), ui.type)}</select></label><h3 style="margin:1.1rem 0 .3rem">Sections</h3>${Object.entries(R.SECTIONS).map(([k, t]) => `<label class="chk"><input type="checkbox" data-sec="${k}" ${ui.on.includes(k) ? 'checked' : ''}>${t}</label>`).join('')}<div style="display:grid;gap:.5rem;margin-top:1rem"><button class="btn main" data-act="print">Print or save as PDF</button><button class="btn" data-act="html">Download web page</button><button class="btn" data-act="md">Download Markdown</button><button class="btn" data-act="csv">Download tables (CSV)</button></div></section><article class="report">${ui.on.length ? R.html(r) : '<p>Pick at least one section.</p>'}</article></div>`;
  },
  data() {
    const how = { derived: 'Rebuilt from the file', external: 'Public source', live: 'Live data', open: 'Still missing' };
    return head('Where the numbers come from', 'Live sources refresh on their own while the app runs. If a pull fails, the app keeps the last good data and says so.') +
    `<section class="panel"><h2>Live sources</h2>${table(['Source', 'Provides', 'Status', 'Data through', 'Refreshes', ''], S.map(s => [s.name, s.gives, { raw: `<span class="tag ${s.keyMissing ? '' : s.error ? 'err' : s.state}">${s.keyMissing ? `Needs ${esc(s.keyKind)}` : s.running ? 'Pulling now' : s.state === 'live' ? `Live, pulled ${day(s.fetchedAt)}` : s.state === 'stale' ? `Last good pull ${day(s.fetchedAt)}` : s.error ? 'Pull failed' : 'Not pulled yet'}</span>${s.keyMissing ? `<br><a href="${safe(s.keyUrl)}" target="_blank" rel="noopener">How to get it</a>, set <code>${esc(s.keyName)}</code>` : s.error ? `<br><small>${esc(s.error)}</small>` : ''}${s.warnings.map(w => `<br><small>${esc(w)}</small>`).join('')}` }, s.asOf || '', s.everyHours < 24 ? `Every ${s.everyHours} hours` : s.everyHours === 24 ? 'Daily' : `Every ${s.everyHours / 24} days`, { raw: s.keyMissing ? '' : `<button class="btn small" data-refresh="${s.id}" ${s.running ? 'disabled' : ''} aria-label="Refresh ${esc(s.name)}">Refresh</button>` }]))}</section>
    <section class="panel"><h2>What was missing from your file</h2><p class="sub">Text between dollar signs was deleted before the file reached this app, probably by a tool that read it as math. Each loss is listed with what replaced it.</p>${table(['Where', 'What was lost', 'Restored', 'Method', 'Basis'], M.repairs.map(r => [r.where, r.lost, r.restored || (r.how === 'live' ? 'Waiting for a Census key' : 'Not available'), how[r.how], r.url ? { raw: `<a href="${safe(r.url)}" target="_blank" rel="noopener">${esc(r.basis)}</a>` } : r.basis]))}</section>`;
  },
};
function history() {
  const h = M.history; return withTable(line({ series: [{ name: 'Imports', color: IM, points: h.map(r => ({ x: r.year, y: r.imports })) }, { name: 'Exports', color: EX, points: h.map(r => ({ x: r.year, y: r.exports })) }], xs: h.map(r => r.year), fmt: v => `$${Math.round(v)}B`, every: innerWidth < 600 ? 4 : 2, label: 'Georgia exports and imports by year', W: half() }), ['Year', '#Exports', '#Imports', '#Total', '#Balance', 'Source'], h.map(r => [r.year, big(r.exports), big(r.imports), big(r.total), `−${big(-r.balance)}`, SRC[r.src]]));
}
const page = () => PAGES[location.hash.slice(1)] ? location.hash.slice(1) : 'overview';
function render(focus) {
  const p = page(), a = document.activeElement, key = a?.dataset && ['ui', 'sc', 'set', 'sec', 'act'].map(k => a.dataset[k] != null && `[data-${k}="${a.dataset[k]}"]${a.dataset.v ? `[data-v="${a.dataset.v}"]` : ''}`).find(Boolean), pos = a?.type === 'search' ? a.selectionStart : null;
  const openD = [...main.querySelectorAll('details')].map(d => d.open), same = main.dataset.p === p;
  $('#nav').innerHTML = Object.entries(PAGES).map(([k, t]) => `<a href="#${k}" ${k === p ? 'aria-current="page"' : ''}>${t}</a>`).join('');
  document.title = `${PAGES[p]} | Georgia Chemical Trade Monitor`; fresh(); main.innerHTML = views[p](); main.dataset.p = p;
  if (same) main.querySelectorAll('details').forEach((d, i) => { d.open = openD[i]; });
  if (focus) { scrollTo(0, 0); main.focus({ preventScroll: true }); } else if (key) { const el = $(key, main); el?.focus({ preventScroll: true }); if (pos != null) el?.setSelectionRange(pos, pos); }
}
function save(name, type, text) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
async function loadModel() { const r = await fetch('/api/model'); if (!r.ok) throw new Error(`Server returned ${r.status}`); ({ model: M, sources: S } = await r.json()); }
let polling;
async function poll() { if (polling) return; polling = true; try { while (S.some(s => s.running)) { await new Promise(r => setTimeout(r, 2500)); await loadModel(); if (!['INPUT', 'SELECT'].includes(document.activeElement?.tagName)) render(); else fresh(); } } catch { /* server went away; next action reports it */ } finally { polling = false; } }

document.addEventListener('click', async e => {
  const b = e.target.closest('button,[data-act]'); if (!b) return; const d = b.dataset;
  if (d.set) { ui[d.set] = d.v; if (d.go && page() !== d.go) { location.hash = d.go; return; } render(); return; }
  if (d.refresh !== undefined) {
    b.disabled = true; b.textContent = 'Refreshing…';
    try { const r = await fetch(`/api/refresh${d.refresh ? `?source=${d.refresh}` : ''}`, { method: 'POST', headers: { 'x-requested-with': 'ga-chem-trade' } }); if (!r.ok) throw new Error(); await loadModel(); render(); }
    catch { b.disabled = false; b.textContent = 'Could not reach the server. Try again'; } return;
  }
  const stamp = new Date().toISOString().slice(0, 10);
  if (d.act === 'print') print();
  if (['html', 'md', 'csv'].includes(d.act)) {
    const r = R.build(M, S, ui), n = `georgia-chemical-${ui.type}-${stamp}`;
    if (d.act === 'md') save(`${n}.md`, 'text/markdown', R.markdown(r)); if (d.act === 'csv') save(`${n}.csv`, 'text/csv', R.csv(r));
    if (d.act === 'html') save(`${n}.html`, 'text/html', `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(r.title)}</title><style>${(await (await fetch('/style.css')).text()).replace(/@font-face\{[^}]*\}/, '')}</style><body style="background:#fff"><main><article class="report">${R.html(r)}</article></main></body></html>`);
  }
  if (d.act === 'csv-trade') save(`georgia-chemical-chapters-${stamp}.csv`, 'text/csv', R.csv(R.build(M, S, { type: 'trade', on: ['trade', 'partners'] })));
});
document.addEventListener('input', e => {
  const t = e.target, d = t.dataset;
  if (d.ui === 'type') { ui.type = t.value; ui.on = null; render(); }
  else if (d.ui) { ui[d.ui] = t.value; if (d.ui === 'scope') ui.hs = 'all'; render(); }
  else if (d.sec) { ui.on = Object.keys(R.SECTIONS).filter(k => k === d.sec ? t.checked : ui.on.includes(k)); render(); }
  else if (d.act === 'preset') { if (PRESETS[t.value]) ui.sc = { ...PRESETS[t.value], id: t.value }; render(); }
  else if (d.sc) { const v = +t.value; if (d.sc === 'start') ui.start = v; else if (d.sc in ui.fixed) ui.fixed[d.sc] = v; else ui.sc = { ...ui.sc, [d.sc]: v, id: 'custom', note: 'Your own combination.' }; later(); }
});
// While a slider is held, update everything except the sliders: replacing one mid-drag would drop the drag.
let timer; const later = () => { timer ??= setTimeout(() => {
  timer = null; const now = main.querySelector('.builder'); if (page() !== 'outlook' || !now) return;
  const next = document.createElement('div'); next.innerHTML = views.outlook();
  const out = next.querySelectorAll('output'); now.querySelectorAll('output').forEach((o, i) => { o.textContent = out[i].textContent; });
  now.lastElementChild.replaceWith(next.querySelector('.builder').lastElementChild);
}, 40); };
document.addEventListener('change', e => { if (e.target.dataset.sc) render(); });
let rs, lastW = innerWidth; addEventListener('resize', () => { if (innerWidth === lastW) return; lastW = innerWidth; clearTimeout(rs); rs = setTimeout(() => M && render(), 150); });
addEventListener('hashchange', () => M && render(true));
bindTips($('#tip'));
loadModel().then(() => { render(); poll(); }).catch(e => { main.innerHTML = `<div class="empty"><p><strong>The data did not load.</strong></p><p>${esc(e.message)}. Check that the server is running, then reload this page.</p></div>`; });
