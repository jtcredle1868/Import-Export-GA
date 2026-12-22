// Scenario maths, shared by the Outlook page and reports.
// Shocks build up evenly and reach their full size in the third forecast year.
export const PRESETS = {
  base: { name: 'Trend continues', volume: 0, price: 0, extra: 0, duty: 0, compliance: 0, note: 'No shocks. The state export trend carries on and chemicals keep their share.' },
  bear: { name: 'Trade war and tighter rules', volume: -10, price: -3.9, extra: 0, duty: 15, compliance: 0.4, note: 'Retaliation and duties flatten exports near the file’s $4.4B stress case.' },
  bull: { name: 'Reshoring and EV demand', volume: 4, price: 2, extra: 0.2, duty: 0, compliance: 0.1, note: 'Battery materials and ASEAN lanes lift exports toward the file’s $5.6B case.' },
};
export const FIXED = { inputShare: 12, passThrough: 50 };
export function project(outlook, s) {
  return outlook.years.map((y, i) => {
    const k = (i + 1) / 3, trend = y.exports * outlook.share;
    return { year: y.year, trend, value: trend * (1 + s.volume / 100 * k) * (1 + s.price / 100 * k) + s.extra * k, half: y.half * outlook.share };
  });
}
// Margin points lost = duty x imported-input share of sales x share not passed on, plus compliance cost.
export const margin = (start, s, f = FIXED) => start - s.duty * f.inputShare / 100 * (1 - f.passThrough / 100) - s.compliance;
