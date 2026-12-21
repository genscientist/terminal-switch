// Shared helpers: the list of prims that registered their own
// Second Life web address, and pushing a new state to them.

// Only accept addresses handed out by Second Life simulators.
export function isSecondLifeUrl(u) {
  try {
    const url = new URL(u);
    return (url.protocol === "http:" || url.protocol === "https:") &&
      /\.(secondlife\.io|lindenlab\.com)$/i.test(url.hostname) &&
      url.pathname.startsWith("/cap/");
  } catch { return false; }
}

export async function pushToPrims(store, state) {
  const prims = (await store.get("prims", { type: "json" })) || {};
  const keys = Object.keys(prims);
  if (!keys.length) return { pushed: 0, total: 0 };

  const results = await Promise.all(keys.map(async (k) => {
    try {
      const r = await fetch(prims[k].url, {
        method: "POST",
        headers: { "content-type": "text/plain" },
        body: state,
        signal: AbortSignal.timeout(4000),
      });
      return r.ok;
    } catch { return false; }
  }));

  // Forget prims that didn't answer (region restarted, prim deleted...).
  // A live prim re-registers by itself within a few minutes.
  const dead = keys.filter((_, i) => !results[i]);
  if (dead.length) {
    const fresh = (await store.get("prims", { type: "json" })) || {};
    for (const k of dead) if (fresh[k] && fresh[k].url === prims[k].url) delete fresh[k];
    await store.setJSON("prims", fresh);
  }
  return { pushed: results.filter(Boolean).length, total: keys.length };
}
