// A prim calls this with its own Second Life web address (from llRequestURL)
// so the website can push changes to it instantly.
//   POST /api/register   body: the prim's URL (plain text)
import { getStore } from "@netlify/blobs";
import { isSecondLifeUrl } from "../lib/prims.mjs";

export default async (req) => {
  const text = (body, status = 200) =>
    new Response(body, { status, headers: { "content-type": "text/plain", "cache-control": "no-store" } });

  if (req.method !== "POST") return text("method not allowed", 405);

  // Second Life adds these headers to every request a script makes.
  const objectKey = req.headers.get("x-secondlife-object-key");
  if (!objectKey) return text("not a Second Life object", 403);

  const url = (await req.text()).trim();
  if (!isSecondLifeUrl(url)) return text("bad url", 400);

  const store = getStore({ name: "terminal-switch", consistency: "strong" });
  const prims = (await store.get("prims", { type: "json" })) || {};
  prims[objectKey] = {
    url,
    name: req.headers.get("x-secondlife-object-name") || "",
    region: req.headers.get("x-secondlife-region") || "",
    at: Date.now(),
  };
  // keep the list small: drop anything not heard from in a day
  for (const k of Object.keys(prims)) if (Date.now() - prims[k].at > 86400000) delete prims[k];
  await store.setJSON("prims", prims);
  return text("registered");
};

export const config = { path: "/api/register" };
