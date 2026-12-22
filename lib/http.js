// fetch wrapper: timeout, bounded retries, and errors that never leak API keys.
const SECRET = /((?:api_?key|key|registrationkey)=)[^&\s]+/gi;
export const redact = s => String(s).replace(SECRET, '$1***');

export async function get(url, { as = 'json', headers = {}, method, body, tries = 3, timeout = 45000 } = {}) {
  let last;
  for (let i = 0; i < tries; i++) {
    if (i) await new Promise(r => setTimeout(r, 800 * 2 ** i));
    try {
      const res = await fetch(url, { method, body, headers: { accept: '*/*', 'user-agent': process.env.HTTP_USER_AGENT || 'ga-chem-trade/1.0', ...headers }, signal: AbortSignal.timeout(timeout) });
      const text = await res.text();
      if (res.status === 204) return as === 'json' ? null : '';
      if (!res.ok) {
        const err = new Error(res.status === 429 ? `${new URL(url).host} is limiting requests from this address (HTTP 429). Try again in an hour.` : `HTTP ${res.status} from ${new URL(url).host}: ${text.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 160)}`);
        err.permanent = res.status < 500; // includes 429: retrying a throttle at once only extends it
        throw err;
      }
      if (as !== 'json') return text;
      try { return JSON.parse(text); }
      catch { const e = new Error(`${new URL(url).host} did not return JSON: ${text.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 160)}`); e.permanent = true; throw e; }
    } catch (e) {
      last = new Error(redact(e.cause?.message ? `${e.message} (${e.cause.message}) [${new URL(url).host}]` : e.message));
      if (e.permanent) break;
    }
  }
  throw last;
}
