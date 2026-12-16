// likes-server: a tiny like counter. One Worker, one table, three routes.
//
//   GET  /api/likes?url=…              → { count }
//   POST /api/likes  { url }           → { count }
//   GET  /api/likes/stats?site=…&limit=… → { total, posts: [{ url, count }] }

// The sites allowed to use this server. Edit cors.json to change them.
import SITES from "../cors.json";

const routes = {
  "GET /api/likes": getLikes,
  "POST /api/likes": addLike,
  "GET /api/likes/stats": getStats,
};

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    const origin = request.headers.get("Origin");

    if (request.method === "OPTIONS") return reply(null, 204, origin);

    const handler = routes[`${request.method} ${pathname}`];
    if (!handler) return reply({ error: "not found" }, 404, origin);

    return handler(request, env.DB, origin);
  },
};

// --- routes ---------------------------------------------------------------

async function getLikes(request, db, origin) {
  const url = cleanUrl(new URL(request.url).searchParams.get("url"));
  if (!url) return reply({ error: "bad url" }, 400, origin);

  return reply({ count: await countLikes(db, url) }, 200, origin);
}

async function addLike(request, db, origin) {
  // Only pages on an allowed site can like themselves.
  if (!SITES.includes(origin)) return reply({ error: "forbidden" }, 403, origin);

  const body = await request.json().catch(() => ({}));
  const url = cleanUrl(body.url);
  if (!url || !url.startsWith(origin + "/")) return reply({ error: "bad url" }, 400, origin);

  await db.prepare("INSERT INTO likes (url) VALUES (?)").bind(url).run();
  return reply({ count: await countLikes(db, url) }, 200, origin);
}

async function getStats(request, db, origin) {
  const params = new URL(request.url).searchParams;
  const site = params.get("site");
  if (site && !SITES.includes(site)) return reply({ error: "bad site" }, 400, origin);

  let limit = parseInt(params.get("limit")) || 20;
  limit = Math.min(Math.max(limit, 1), 100);

  // Every stored URL starts with its site + "/", so this prefix picks one site.
  // No site means an empty prefix, which matches everything.
  const prefix = site ? site + "/" : "";
  const onSite = "substr(url, 1, length(?1)) = ?1";

  const { results: posts } = await db
    .prepare(`SELECT url, COUNT(*) AS count FROM likes WHERE ${onSite}
              GROUP BY url ORDER BY count DESC, url LIMIT ?2`)
    .bind(prefix, limit)
    .all();

  const { total } = await db
    .prepare(`SELECT COUNT(*) AS total FROM likes WHERE ${onSite}`)
    .bind(prefix)
    .first();

  return reply({ total, posts }, 200, origin);
}

// --- helpers --------------------------------------------------------------

async function countLikes(db, url) {
  const { count } = await db.prepare("SELECT COUNT(*) AS count FROM likes WHERE url = ?").bind(url).first();
  return count;
}

// Keep only origin + path, so /post, /post/ and /post?ref=x count as one page.
// Returns null for anything that isn't a URL on an allowed site.
function cleanUrl(raw) {
  if (!raw) return null;
  try {
    const u = new URL(raw);
    if (!SITES.includes(u.origin)) return null;
    return u.origin + (u.pathname.replace(/\/+$/, "") || "/");
  } catch {
    return null;
  }
}

// JSON response with CORS headers for the site that asked.
function reply(data, status, origin) {
  const headers = {
    "Access-Control-Allow-Origin": SITES.includes(origin) ? origin : SITES[0],
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    Vary: "Origin",
  };
  return data === null ? new Response(null, { status, headers }) : Response.json(data, { status, headers });
}
