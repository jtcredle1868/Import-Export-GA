export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const tipAttr = (h, lines) => `data-tip="${esc(JSON.stringify([h, ...lines]))}"`;
export function ticks(lo, hi, n = 5) {
  const raw = (hi - lo) / n || 1, p = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].map(k => k * p).find(s => s >= raw);
  const out = []; for (let v = Math.floor(lo / step) * step; v < hi + step * .999; v += step) out.push(+v.toPrecision(10)); return out;
}
const legend = s => s.length > 1 ? `<div class="legend">${s.map(x => `<span><i style="background:${x.color}"></i>${esc(x.name)}</span>`).join('')}</div>` : '';

// series: [{name, color, points:[{x: label, y}]}] share one ordered x list. band: [{x, lo, hi}]
export function line({ series, xs, fmt, band, zero = true, every, label, split, W = 640, H = 270 }) {
  const all = [...series.flatMap(s => s.points.map(p => p.y)), ...(band || []).flatMap(b => [b.lo, b.hi])].filter(v => v != null);
  if (!all.length) return '';
  const tk = ticks(zero ? Math.min(0, ...all) : Math.min(...all), Math.max(...all)), lo = tk[0], hi = tk.at(-1), L = 52, R = 64, T = 10, B = 26;
  const X = i => L + (xs.length > 1 ? i / (xs.length - 1) : .5) * (W - L - R), Y = v => T + (1 - (v - lo) / (hi - lo)) * (H - T - B), ix = Object.fromEntries(xs.map((x, i) => [x, i]));
  // Widen the label step until the labels fit; keep multiples of `every` so monthly charts stay on the same month.
  const fit = Math.max(1, Math.floor((W - L - R) / (Math.max(...xs.map(x => String(x).length)) * 6.5 + 14))), need = Math.ceil(xs.length / Math.min(8, fit));
  const step = every ? Math.ceil(need / every) * every : need;
  let g = tk.map(t => `<line x1="${L}" x2="${W - R}" y1="${Y(t)}" y2="${Y(t)}" stroke="var(--grid)"/><text x="${L - 8}" y="${Y(t) + 4}" text-anchor="end">${esc(fmt(t))}</text>`).join('');
  g += xs.map((x, i) => (xs.length - 1 - i) % step ? '' : `<text x="${X(i)}" y="${H - 6}" text-anchor="middle">${esc(x)}</text>`).join('');
  if (band?.length) g += `<path d="M${band.map(b => `${X(ix[b.x])},${Y(b.hi)}`).join('L')}L${[...band].reverse().map(b => `${X(ix[b.x])},${Y(b.lo)}`).join('L')}Z" fill="${series[0].color}" opacity=".12"/>`;
  if (split != null) g += `<line x1="${X(ix[split])}" x2="${X(ix[split])}" y1="${T}" y2="${H - B}" stroke="var(--ink2)" stroke-width="1.5" stroke-dasharray="6 4"/><text x="${X(ix[split]) + 6}" y="${T + 11}">Forecast</text>`;
  const ends = [];
  for (const s of [...series].reverse()) {
    const p = s.points.filter(q => q.y != null && ix[q.x] != null); if (!p.length) continue;
    g += `<path d="M${p.map(q => `${X(ix[q.x]).toFixed(1)},${Y(q.y).toFixed(1)}`).join('L')}" fill="none" stroke="${s.color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
    const e = p.at(-1), y = Y(e.y); g += `<circle cx="${X(ix[e.x])}" cy="${y}" r="4.5" fill="${s.color}" stroke="var(--surface)" stroke-width="2"/>`;
    if (!ends.some(v => Math.abs(v - y) < 15)) { ends.push(y); g += `<text class="v" x="${X(ix[e.x]) + 9}" y="${y + 4}">${esc(fmt(e.y))}</text>`; }
  }
  const w = (W - L - R) / Math.max(1, xs.length - 1);
  g += xs.map((x, i) => { const b = band?.find(q => q.x === x); return `<rect class="hit" x="${X(i) - w / 2}" y="${T}" width="${w}" height="${H - T - B}" fill="transparent" ${tipAttr(x, [...series.map(s => { const q = s.points.find(q => q.x === x); return q?.y != null ? `${s.name}: ${fmt(q.y)}` : null; }).filter(Boolean), ...(b && b.hi !== b.lo ? [`95% range: ${fmt(b.lo)} to ${fmt(b.hi)}`] : [])])}/>`; }).join('');
  return `<div class="chart">${legend(series)}<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}">${g}</svg></div>`;
}

// rows: [{name, values:[..], note}]; series: [{name,color}]
export function bars({ rows, series, fmt, label, W = 640, left = 190 }) {
  left = Math.min(left, W * .52);
  const max = Math.max(...rows.flatMap(r => r.values.map(v => v || 0)), 1e-9), bh = series.length > 1 ? 11 : 16, rh = series.length * (bh + 2) + 13, H = rows.length * rh, S = (W - left - 74) / max;
  const g = rows.map((r, i) => {
    const y = i * rh + 6;
    return `<text x="${left - 10}" y="${y + (rh - 13) / 2 + 4}" text-anchor="end" style="fill:var(--ink)">${esc(r.name)}</text>` + r.values.map((v, k) => {
      const yy = y + k * (bh + 2);
      if (v == null) return `<text x="${left + 4}" y="${yy + bh - 1}">${esc(r.missing?.[k] || 'no data')}</text>`;
      const w = Math.max(v * S, 1), q = Math.min(4, w / 2);
      return `<path d="M${left},${yy}h${w - q}q${q},0 ${q},${q}v${bh - 2 * q}q0,${q} ${-q},${q}h${-(w - q)}z" fill="${series[k].color}"/><text class="v" x="${left + w + 6}" y="${yy + bh - 1}">${esc(fmt(v))}</text>`;
    }).join('') + `<rect class="hit" x="0" y="${i * rh}" width="${W}" height="${rh}" fill="transparent" ${tipAttr(r.name, [...series.map((s, k) => `${s.name}: ${r.values[k] == null ? r.missing?.[k] || 'no data' : fmt(r.values[k])}`), ...(r.note ? [r.note] : [])])}/>`;
  }).join('');
  return `<div class="chart">${legend(series)}<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}">${g}</svg></div>`;
}

export function bindTips(tip) {
  const hide = () => { tip.hidden = true; };
  document.addEventListener('pointermove', e => {
    const t = e.target.closest?.('[data-tip]'); if (!t) return hide();
    const [h, ...l] = JSON.parse(t.dataset.tip); tip.innerHTML = `<b>${esc(h)}</b>${l.map(esc).join('<br>')}`; tip.hidden = false;
    tip.style.left = `${Math.min(e.clientX + 14, innerWidth - tip.offsetWidth - 8)}px`; tip.style.top = `${Math.max(8, Math.min(e.clientY + 14, innerHeight - tip.offsetHeight - 8))}px`;
  });
  document.addEventListener('scroll', hide, true); document.addEventListener('pointerleave', hide);
}
