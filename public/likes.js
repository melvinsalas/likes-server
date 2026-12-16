// likes.js: turns any [data-likes] element into a like button.
//
//   <button data-likes>♥ <span data-likes-count>…</span></button>
//   <script src="https://<your-likes-domain>/likes.js" defer></script>
//
// An empty data-likes likes the current page. To like another page, give its URL:
//   <button data-likes="https://mydomain.com/another-post">…</button>
//
// One like per browser: it's remembered in localStorage. Liked buttons get
// disabled and the "liked" class, so you can style them.

(() => {
  // The API lives on the same host that served this script.
  const API = new URL("/api/likes", document.currentScript.src).href;

  for (const button of document.querySelectorAll("[data-likes]")) {
    setUp(button);
  }

  function setUp(button) {
    const url = cleanUrl(button.dataset.likes || location.href);
    const counter = button.querySelector("[data-likes-count]") || button;

    if (alreadyLiked(url)) markLiked(button);

    fetch(`${API}?url=${encodeURIComponent(url)}`)
      .then((res) => showCount(res, counter))
      .catch(() => {});

    button.addEventListener("click", async () => {
      if (alreadyLiked(url)) return;

      // Mark it right away so double clicks don't count twice.
      remember(url, true);
      markLiked(button);

      try {
        const res = await fetch(API, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url }),
        });
        if (!res.ok) throw new Error();
        await showCount(res, counter);
      } catch {
        // The like didn't make it: let them try again.
        remember(url, false);
        unmarkLiked(button);
      }
    });
  }

  // --- helpers ------------------------------------------------------------

  async function showCount(res, counter) {
    if (!res.ok) return;
    const { count } = await res.json();
    counter.textContent = count;
  }

  function markLiked(button) {
    button.disabled = true;
    button.classList.add("liked");
  }

  function unmarkLiked(button) {
    button.disabled = false;
    button.classList.remove("liked");
  }

  // localStorage can throw (private mode, blocked storage), so every use is wrapped.
  function alreadyLiked(url) {
    try {
      return localStorage.getItem(`liked:${url}`) === "1";
    } catch {
      return false;
    }
  }

  function remember(url, liked) {
    try {
      if (liked) localStorage.setItem(`liked:${url}`, "1");
      else localStorage.removeItem(`liked:${url}`);
    } catch {}
  }

  // Same rule as the server: origin + path, so /post, /post/ and /post?ref=x are one page.
  function cleanUrl(raw) {
    const u = new URL(raw, location.href);
    return u.origin + (u.pathname.replace(/\/+$/, "") || "/");
  }
})();
