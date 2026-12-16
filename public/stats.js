// stats.js: adds likesStats(), which fetches the most liked posts so you can render them.
//
//   <script src="https://<your-likes-domain>/stats.js" defer></script>
//   <script type="module">
//     const { total, posts } = await likesStats({ limit: 5 });
//     posts.map(({ url, count }) => ...);
//   </script>
//
// Options:
//   site   an origin from cors.json (default: the current site)
//   limit  how many posts, 1 to 100 (default: 20)
//
// Resolves to { total, posts: [{ url, count }] }, most liked first.
// total counts every like on the site, not only the posts listed.

(() => {
  // The API lives on the same host that served this script.
  const API = new URL("/api/likes/stats", document.currentScript.src).href;

  window.likesStats = async function likesStats({ site = location.origin, limit = 20 } = {}) {
    const params = new URLSearchParams({ site, limit });
    const res = await fetch(`${API}?${params}`);

    if (!res.ok) {
      const { error = "" } = await res.json().catch(() => ({}));
      throw new Error(`likesStats: ${res.status} ${error}`.trim());
    }

    return res.json();
  };
})();
