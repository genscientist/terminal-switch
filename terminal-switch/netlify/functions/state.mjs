// Stores the switch state ("open" or "close") so both the website
// and the Second Life prim can read it.
//   GET  /api/state            -> plain text: open | close
//   POST /api/state  {"state":"open"}  -> saves it
import { getStore } from "@netlify/blobs";

const VALID = ["open", "close"];

export default async (req) => {
  const store = getStore({ name: "terminal-switch", consistency: "strong" });
  const headers = {
    "content-type": "text/plain; charset=utf-8",
    "cache-control": "no-store",
  };

  if (req.method === "POST") {
    let body = {};
    try { body = await req.json(); } catch {}
    const state = String(body.state || "").toLowerCase();
    if (!VALID.includes(state)) {
      return new Response("bad state", { status: 400, headers });
    }
    await store.set("state", state);
    return new Response(state, { headers });
  }

  if (req.method === "GET") {
    const state = (await store.get("state")) || "close";
    return new Response(state, { headers });
  }

  return new Response("method not allowed", { status: 405, headers });
};

export const config = { path: "/api/state" };
