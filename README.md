# likes-server

Like counter for static sites and blogs. Cloudflare Worker + D1.
Each like is one row: `url` + `created_at` (UTC).

## Configure allowed sites (CORS)

Copy the example and edit `cors.json` with the origins that may read and record
likes (protocol + domain, no trailing slash). `cors.json` is git-ignored, so your
domains stay out of the repo; the Worker won't build without it.

```bash
cp cors.example.json cors.json
```

```json
[
  "https://mydomain.com",
  "https://blog.mydomain.com",
  "http://localhost:4321"
]
```

Only likes for URLs on those domains are counted. Redeploy after changing it.

## Deploy

The Worker's domain is not stored in the project: pass it with `--domain` on every
deploy, using the `LIKES_DOMAIN` variable. `likes.js` finds the API on whatever
host served it, so it needs no changes.

```bash
# one time
npx wrangler d1 create likes            # copy the database_id into wrangler.toml
npx wrangler d1 execute likes --remote --file=schema.sql

# every deploy (bash)
export LIKES_DOMAIN=likes.mydomain.com
npx wrangler deploy --domain "$LIKES_DOMAIN"
```

```powershell
# every deploy (PowerShell)
$env:LIKES_DOMAIN = "likes.mydomain.com"
npx wrangler deploy --domain $env:LIKES_DOMAIN
```

Always pass `--domain`: the domain lives only in that flag.

## Use it on the blog (Astro)

Replace `likes.mydomain.com` with your `LIKES_DOMAIN`:

```html
<button data-likes>♥ <span data-likes-count>…</span></button>
<script src="https://likes.mydomain.com/likes.js" defer></script>
```

## Show the most liked posts

`stats.js` adds a `likesStats()` function that returns the data, so you render it
however you like:

```html
<ul id="top-posts"></ul>
<script src="https://likes.mydomain.com/stats.js" defer></script>
<script type="module">
  const { total, posts } = await likesStats({ limit: 5 });
  document.getElementById("top-posts").innerHTML = posts
    .map(({ url, count }) => `<li><a href="${url}">${url}</a> ♥ ${count}</li>`)
    .join("");
</script>
```

- Resolves to `{ total, posts: [{ url, count }] }`, most liked first. `total`
  counts every like on the site, not only the posts listed.
- `site`: an origin from `cors.json`. Defaults to the current site.
- `limit`: 1 to 100. Defaults to 20.

In Astro, add `is:inline` to both `<script>` tags so they run in this order.

## View the likes

```bash
# per post
npx wrangler d1 execute likes --remote --command \
  "SELECT url, COUNT(*) AS likes FROM likes GROUP BY url ORDER BY likes DESC"

# most recent
npx wrangler d1 execute likes --remote --command \
  "SELECT * FROM likes ORDER BY id DESC LIMIT 20"
```
