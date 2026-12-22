// How a factor's impact, likelihood and live signal combine into one 0-4 rating.
// This is the main judgment call in the app, so it lives alone and is easy to change.
//   impact, likelihood: 1-4 analyst scores from baseline.js
//   signal: -1 (live data says it is easing) to +1 (worsening); 0 when there is no live signal
export function rateFactor({ impact, likelihood, signal = 0 }) {
  const base = Math.sqrt(impact * likelihood); // both must be high for a high score
  const score = Math.max(0, Math.min(4, base + 0.5 * signal));
  return { score: +score.toFixed(2), level: Math.round(score) };
}
export const LEVELS = ['Minimal', 'Low', 'Moderate', 'High', 'Critical'];
