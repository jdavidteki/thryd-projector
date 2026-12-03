// thryd-projector-wake: tiny public relay. The projector page POSTs {type:"box_wake", reason:"bank_dry"|"menu", run, job, action, ts};
// this Worker validates it and forwards it to the box-wake webhook. WEBHOOK_URL and WEBHOOK_KEY are encrypted Worker secrets
// (never in this file, never in the page). Sent as `Authorization: Bearer <WEBHOOK_KEY>`.
const ALLOW_ORIGIN = 'https://jdavidteki.github.io';
const MAX_BODY = 2048;
const REASONS = ['bank_dry', 'menu'];
const seen = new Map();            // per-isolate dedupe: identical wake within DEDUPE_MS is acknowledged but not forwarded
const DEDUPE_MS = 30000;

function cors(origin) {
  return {
    'Access-Control-Allow-Origin': origin === ALLOW_ORIGIN ? ALLOW_ORIGIN : ALLOW_ORIGIN,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin',
  };
}
function reply(status, obj, origin) {
  return new Response(obj == null ? null : JSON.stringify(obj), {
    status, headers: Object.assign({ 'Content-Type': 'application/json' }, cors(origin)),
  });
}
const str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : undefined);

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(origin) });
    if (request.method !== 'POST') return reply(405, { ok: false, error: 'method' }, origin);
    if (origin && origin !== ALLOW_ORIGIN) return reply(403, { ok: false, error: 'origin' }, origin);

    const len = parseInt(request.headers.get('Content-Length') || '0', 10);
    if (len > MAX_BODY) return reply(413, { ok: false, error: 'too_large' }, origin);
    const text = await request.text();
    if (text.length > MAX_BODY) return reply(413, { ok: false, error: 'too_large' }, origin);
    let b;
    try { b = JSON.parse(text); } catch (e) { return reply(400, { ok: false, error: 'json' }, origin); }
    if (!b || typeof b !== 'object' || b.type !== 'box_wake' || !REASONS.includes(b.reason)) {
      return reply(400, { ok: false, error: 'shape' }, origin);
    }
    const out = { type: 'box_wake', reason: b.reason, run: str(b.run, 40), job: str(b.job, 20), action: str(b.action, 80), ts: str(b.ts, 40) };

    if (!env.WEBHOOK_URL || !env.WEBHOOK_KEY) return reply(500, { ok: false, error: 'not_configured' }, origin);

    const key = [out.reason, out.run, out.job, out.action].join('|');
    const now = Date.now();
    for (const [k, t] of seen) if (now - t > DEDUPE_MS) seen.delete(k);
    if (seen.has(key)) return reply(202, { ok: true, deduped: true }, origin);
    seen.set(key, now);

    try {
      const r = await fetch(env.WEBHOOK_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + env.WEBHOOK_KEY },
        body: JSON.stringify(out),
        signal: AbortSignal.timeout(8000),
      });
      if (!r.ok) { seen.delete(key); return reply(502, { ok: false, error: 'upstream', status: r.status }, origin); }
      return reply(202, { ok: true }, origin);
    } catch (e) {
      seen.delete(key);
      return reply(502, { ok: false, error: 'upstream' }, origin);
    }
  },
};
