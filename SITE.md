# Site architecture

The root menu in `index.html` uses four ordinary links. Its background image is a two-by-two atlas in `assets/destinations.png`. CSS positions each quadrant, and the bundled GSAP library adds motion when the visitor allows it.

The Chinese studio lives at `chinese.html`. Phones use `mobile/`, and the desktop PWA keeps its root identity. The vocabulary module loads four independent scripts that attach level selection, card rendering, review and word browsing to the same learner object. They can arrive in any order. Review uses the existing SM-2 decks and leaves completed decks intact.

## Connect Daily AI News

1. Set up read access to public posts in the [X developer console](https://developer.x.com/). Check API pricing before enabling automatic reads.
2. Open the repository's [Actions secrets](https://github.com/TruftedBug89/TruftedBug89.github.io/settings/secrets/actions). Create `X_BEARER_TOKEN` for the app bearer token and `X_USER_ID` for the curator's numeric X account ID. Keep both out of source files.
3. Once the changes are on the default branch, run **Deploy static site to GitHub Pages** from Actions. Check `/news.html` and the public `/news.json` after deployment.

The workflow runs on pushes to main, on manual dispatch and daily at 06:17 UTC. With both secrets absent it publishes the checked-in empty feed. Partial configuration or a failed HTTP request stops deployment so the previous site stays online. Remove both secrets and run the workflow again to clear the published feed.

The build reads up to 50 non-reply timeline entries, then looks up up to 30 unique repost originals. Reposting is the editorial selection mechanism. There is no automatic AI topic filter. Only standalone public originals with author metadata are eligible. Original posts by the curator, self-reposts, quotes, replies, known curator references and unavailable sources are omitted. The public file contains original text, author attribution, avatar URL, original timestamp and source link. Raw API responses stay in memory.

The browser requests the public file and loads author avatars from X's image CDN. It never requests the private timeline. This hides the curator's direct account details but cannot prevent correlation by selection, ordering, indirect references or external links. Removed content may remain visible until the next successful refresh.

## Verify

Run `npm --prefix tests test` with Node.js 22 or newer. Tests use synthetic timelines and simulated speech and timers. They require no X credentials or network access.
