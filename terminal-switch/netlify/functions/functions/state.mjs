// The switch. Remembers "open" or "close", enforces a cooldown between
// changes, and pushes every change straight to the registered prims.
//   GET  /api/state           -> plain text: open | close   (used by the prim)
//   GET  /api/state?json=1    -> {"state","cooldownMs","retryInMs","prims"}  (used by the page)
//   POST /api/state  {"state":"open"} -> saves it, pushes to prims
import { getStore } from "@netlify/blobs";
import { pushToPrims } from "../lib/prims.mjs";

// Minimum time between two switches, for everyone. Keeps the prim
// (and Second Life's script limits) from being spammed.
const COOLDOWN_MS = 3000;
const VALID = ["open", "close"];

const store = () => getStore({ name: "terminal-switch", consistency: "strong" });

async function readState(s) {
  const raw = await s.get("switch", { type: "json" });
  if (raw && VALID.includes(raw.state)) return raw;
  // older versions stored plain text under "state"
  const old = await s.get("state");
  return { state: VALID.includes(old) ? old : "close", changedAt: 0 };
}

const json = (obj, status = 200, extra = {}) =>
  new Response(JSON.stringify(obj), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store", ...extra },
  });

export default async (req) => {
  const s = store();
  const now = Date.now();

  if (req.method === "GET") {
    const cur = await readState(s);
    if (new URL(req.url).searchParams.has("json")) {
      const prims = (await s.get("prims", { type: "json" })) || {};
      return json({
        state: cur.state,
        cooldownMs: COOLDOWN_MS,
        retryInMs: Math.max(0, cur.changedAt + COOLDOWN_MS - now),
        prims: Object.keys(prims).length,
      });
    }
    return new Response(cur.state, {
      headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
    });
  }

  if (req.method === "POST") {
    let body = {};
    try { body = await req.json(); } catch {}
    const wanted = String(body.state || "").toLowerCase();
    if (!VALID.includes(wanted)) return json({ error: "bad state" }, 400);

    const cur = await readState(s);
    const wait = cur.changedAt + COOLDOWN_MS - now;
    if (wait > 0) {
      return json({ error: "cooldown", state: cur.state, retryInMs: wait },
        429, { "retry-after": String(Math.ceil(wait / 1000)) });
    }
    if (wanted === cur.state) {
      return json({ state: cur.state, pushed: 0, total: 0, cooldownMs: 0 });
    }

    await s.setJSON("switch", { state: wanted, changedAt: now });
    const { pushed, total } = await pushToPrims(s, wanted);
    return json({ state: wanted, pushed, total, cooldownMs: COOLDOWN_MS });
  }

  return json({ error: "method not allowed" }, 405);
};

export const config = { path: "/api/state" };
