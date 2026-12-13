# Site architecture

The root menu in `index.html` uses four ordinary links. Its background image is a two-by-two atlas in `assets/destinations.png`. CSS positions each quadrant, and the bundled GSAP library adds motion when the visitor allows it.

The Chinese studio lives at `chinese.html`. Phones use `mobile/`, and the desktop PWA keeps its root identity. The vocabulary module loads four independent scripts that attach level selection, card rendering, review and word browsing to the same learner object. They can arrive in any order. Review uses the existing SM-2 decks and leaves completed decks intact.

Desktop module links use `#module-<name>`. The controller in `js/app.js` owns navigation and history. Deferred scripts in `js/study-start.js`, `js/study-controls.js` and `js/study-dialogs.js` register startup, input and dialog methods before DOMContentLoaded. The phone redirect translates desktop shortcuts to mobile routes.

Both study pages load `css/edition.css` for shared colors and typography. Desktop uses `css/studio.css` and `css/practice.css` for layout and exercises. The standalone phone layout uses `mobile/edition.css`. Both pages load `js/appearance.js` early to apply the system theme or the saved `zhi.appearance` preference independently of study progress. When updating shared assets, refresh both service worker caches.

## Connect My Feed

1. Get an API key from the [TwexAPI dashboard](https://twexapi.io/dashboard). Review [credit pricing](https://docs.twexapi.io/guides/pricing). A public X profile is required. No X password or session cookie is needed.
2. In [Actions secrets](https://github.com/TruftedBug89/TruftedBug89.github.io/settings/secrets/actions), create `TWEXAPI_KEY` for the TwexAPI key and `X_SCREEN_NAME` for the public X handle (with or without @). Keep both out of source files.
3. Once the changes are on the default branch, run **Deploy static site to GitHub Pages** from Actions. Check `/news.html` and the public `/news.json` after deployment.

The workflow runs on pushes to main, on manual dispatch and daily at 06:17 UTC. With both secrets absent it publishes the checked-in empty feed. Partial configuration or a failed HTTP request stops deployment so the previous site stays online. Remove both secrets and run the workflow again to clear the published feed.

Each build sends the handle to TwexAPI for one page of up to 20 recent native reposts, ordered newest first. The search usually covers 7 to 10 days. Each successful refresh replaces the feed, including when there are no results. Only nested originals from matching accounts are considered. Original posts by the curator, self-reposts, quotes, replies, known curator references and unavailable sources are omitted. Original poster attribution (`author`, `@handle`, avatar URL, and `x.com` status links) is stripped so the public file contains only original post text, extracted photos/videos/GIFs, external non-X links, and the original timestamp. Raw API responses stay in memory.

The browser requests the public file and loads media directly from X's media CDN with `no-referrer`. It never requests the private timeline. While direct poster and curator identity fields are omitted from the published file, repost ordering or verbatim text search can still be correlated externally. Removed content may remain visible until the next successful refresh.

## Verify

Run `npm --prefix tests test` with Node.js 22 or newer. Tests use synthetic TwexAPI results and simulated speech and timers. They require no credentials or network access.
