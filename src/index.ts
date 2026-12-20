export interface Env {
  KV: KVNamespace;
}

type Meta = { name: string; score: number; ch: string; t: number };

const LIST_MAX = 50;
const MAX_SCORE = 9_999_999_999;

const json = (data: unknown, status = 200, cache = "no-store") =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json", "cache-control": cache },
  });

// Lexicographic order in KV: higher score => smaller key => listed first.
const scoreKey = (score: number, lower: string) =>
  `s:${String(MAX_SCORE - score).padStart(10, "0")}:${lower}`;

function cleanName(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const n = v
    .normalize("NFKC")
    .replace(/[^\p{L}\p{N} _.\-]/gu, "")
    .trim()
    .slice(0, 14);
  return n.length >= 2 ? n : null;
}

async function top(env: Env, limit: number) {
  const res = await env.KV.list<Meta>({ prefix: "s:", limit });
  return res.keys.map((k, i) => ({
    rank: i + 1,
    name: k.metadata?.name ?? "?",
    score: k.metadata?.score ?? 0,
    ch: k.metadata?.ch ?? "",
  }));
}

async function handleScore(req: Request, env: Env) {
  let body: any;
  try {
    body = await req.json();
  } catch {
    return json({ error: "bad json" }, 400);
  }

  const name = cleanName(body?.name);
  const score = Math.floor(Number(body?.score));
  const coins = Math.floor(Number(body?.coins));
  const duration = Number(body?.duration);
  const ch = typeof body?.ch === "string" ? body.ch.slice(0, 12) : "";

  if (!name) return json({ error: "name must be 2-14 letters/numbers" }, 400);
  if (!Number.isFinite(score) || score < 0 || score > 5_000_000)
    return json({ error: "bad score" }, 400);
  if (!Number.isFinite(coins) || coins < 0 || coins > 10_000)
    return json({ error: "bad coins" }, 400);
  if (!Number.isFinite(duration) || duration < 1 || duration > 3600)
    return json({ error: "bad duration" }, 400);

  // Basic plausibility check (the client is untrusted).
  const maxPossible = duration * 80 + coins * 25 + 100;
  if (score > maxPossible) return json({ error: "implausible score" }, 400);

  const lower = name.toLowerCase();
  const nKey = `n:${lower}`;
  const oldRaw = await env.KV.get(nKey);
  const old = oldRaw ? Number(oldRaw) : -1;

  if (old >= score) {
    return json({ saved: false, best: old });
  }

  const meta: Meta = { name, score, ch, t: Date.now() };
  await env.KV.put(scoreKey(score, lower), "1", { metadata: meta });
  await env.KV.put(nKey, String(score));
  if (old >= 0) await env.KV.delete(scoreKey(old, lower));

  const board = await top(env, 100);
  const idx = board.findIndex((r) => r.name.toLowerCase() === lower);
  return json({ saved: true, best: score, rank: idx >= 0 ? idx + 1 : null });
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);

    if (url.pathname === "/api/leaderboard" && req.method === "GET") {
      const n = Math.min(LIST_MAX, Math.max(1, Number(url.searchParams.get("n")) || 10));
      return json(await top(env, n), 200, "public, max-age=5");
    }

    if (url.pathname === "/api/score" && req.method === "POST") {
      return handleScore(req, env);
    }

    if (url.pathname.startsWith("/api/")) return json({ error: "not found" }, 404);
    return new Response("Not found", { status: 404 });
  },
} satisfies ExportedHandler<Env>;
