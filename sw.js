const VERSION = '14';
const CACHE_NAME = 'chinese-master-v14';
const LARGE_DATA_FILES = [
  'reading-mega', 'hsk-quadruple', 'reading-charmatch-extra',
  'reading-passage-extra', 'dialogues-mega', 'listening-comprehension-extra',
  'reading-sentence-extra', 'reading-radicals-extra', 'grammar-mega',
  'speaking-mega'
];

const PRECACHE_URLS = [
  '/',
  '/chinese.html',
  '/news.html',
  '/css/portal.css',
  '/css/news.css',
  '/js/portal.js',
  '/js/news.js',
  '/assets/destinations.png',
  '/assets/hero-zen-studio.jpg',
  '/assets/vocab-mastery-card.jpg',
  '/assets/culture-dialogue-bg.jpg',
  '/css/themes.css',
  '/css/edition.css',
  '/css/studio.css',
  '/css/practice.css',
  '/js/appearance.js',
  '/assets/river-study.svg',
  '/css/modern-theme.css',
  '/css/styles.css',
  '/css/responsive.css',
  '/css/activity-ui.css',
  '/css/animations.css',
  '/css/components.css',
  '/css/components-learner.css',
  '/css/bottom-sheet.css',
  '/css/character-tooltip.css',
  '/css/consent-ui.css',
  '/css/mobile-shell.css',
  '/css/mobile-tabbar.css',
  '/css/network-status.css',
  '/css/pinyin-toggle.css',
  '/css/placement-test.css',
  '/css/loading.css',
  '/css/future-ui.css',
  '/css/canvas-ui.css',
  '/js/canvas-ui.js',
  '/components/tone-visualizer.js',
  '/components/stroke-canvas.js',
  '/js/canvas-rings.js',
  '/js/utils.js',
  '/js/storage.js',
  '/js/session.js',
  '/js/error-logger.js',
  '/js/future-ui.js',
  '/js/analytics-engine.js',
  '/js/app.js',
  '/js/study-start.js',
  '/js/study-controls.js',
  '/js/study-dialogs.js',
  '/js/audio.js',
  '/js/animations.js',
  '/js/data-loader.js',
  '/js/daily-streak.js',
  '/js/level-tracker.js',
  '/js/load-progress.js',
  '/js/missions.js',
  '/js/mobile-shell.js',
  '/js/pinyin-toggle.js',
  '/js/progress.js',
  '/js/recurring-rewards.js',
  '/js/sm2.js',
  '/js/tone-practice.js',
  '/js/advanced-learning.js',
  '/js/register-sw.js',
  '/vendor/gsap.min.js',
  '/vendor/ScrollTrigger.min.js',
  '/vendor/lenis.min.js',
  '/legal/cookies.html',
  '/legal/privacy.html',
  '/legal/terms.html',
  '/manifest.json',
  '/robots.txt',
  '/structured-data.json',
  '/favicon.svg',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/icon-maskable-192.png',
  '/icons/icon-maskable-512.png',
  '/screenshots/desktop.png',
  '/screenshots/mobile.png',
  '/css/ai-tutor.css',
  '/js/i18n.js',
  '/js/ai-tutor.js',
  '/components/focus-timer.js',
  '/data/vocabulary.js',
  '/data/vocabulary-extended.js',
  '/data/vocabulary-mega.js',
  '/data/hsk1.js',
  '/data/hsk2.js',
  '/data/hsk3.js',
  '/data/hsk4.js',
  '/data/hsk5.js',
  '/data/grammar.js',
  '/data/listening.js',
  '/data/reading.js',
  '/data/dialogues.js',
  '/data/cultural.js',
  '/data/speaking.js',
  '/data/real-world-phrases.js',
  '/components/bottom-sheet.js',
  '/components/character-tooltip.js',
  '/components/word-of-the-day.js',
  '/components/consent-ui.js',
  '/components/network-status.js',
  '/components/session-manager-ui.js',
  '/components/data-manager.js',
  '/components/mobile-tabbar.js',
  '/components/achievements.js',
  '/components/dashboard.js',
  '/data/placement-bank.js',
  '/components/vocabulary-learner.js',
  '/components/vocabulary-cards.js',
  '/components/vocabulary-review.js',
  '/components/vocabulary-browser.js',
  '/js/lazy-loader.js',
];

self.addEventListener('install', function(event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function(cache) {
      return Promise.allSettled(
        Array.from(new Set(PRECACHE_URLS)).map(function(url) {
          return cache.add(url).catch(function(err) {
            console.warn('SW: failed to precache ' + url, err);
          });
        })
      );
    }).then(function() {
      return self.skipWaiting();
    })
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('activate', function(event) {
  event.waitUntil(
    caches.keys().then(function(keys) {
      var oldCaches = keys.filter(function(key) { return key.startsWith('chinese-master-') && key !== CACHE_NAME; });
      var deleted = oldCaches.length > 0;
      return Promise.all(
        oldCaches.map(function(key) { return caches.delete(key); })
      ).then(function() {
        if (deleted) {
          self.clients.matchAll({ includeUncontrolled: true }).then(function(clients) {
            clients.forEach(function(client) {
              client.postMessage({ type: 'NEW_VERSION' });
            });
          });
        }
      });
    }).then(function() {
      return self.clients.claim();
    })
  );
});

function isLargeData(url) {
  return LARGE_DATA_FILES.some(function(f) { return url.indexOf(f) !== -1; });
}

self.addEventListener('fetch', function(event) {
  var url = new URL(event.request.url);

  if (event.request.method !== 'GET') return;

  // Intercept data requests (e.g. vocabulary-hsk*.jsonl) and dynamically/lazily cache them upon fetch
  if (url.pathname.indexOf('/data/') !== -1) {
    event.respondWith(
      caches.match(event.request).then(function(cached) {
        var fetched = fetch(event.request).then(function(response) {
          if (response && response.status === 200 && !isLargeData(url.pathname)) {
            // Ensure lazy caching only happens for vocabulary-hsk*.jsonl
            if (url.pathname.indexOf('vocabulary-hsk') !== -1 && url.pathname.endsWith('.jsonl')) {
              var clone = response.clone();
              caches.open(CACHE_NAME).then(function(cache) {
                cache.put(event.request, clone);
              });
            }
          }
          return response;
        });
        return cached || fetched;
      })
    );
    return;
  }

  event.respondWith(
    fetch(event.request).catch(function() {
      return caches.match(event.request).then(function(cached) {
        if (cached) return cached;
        if (event.request.mode === 'navigate' || (event.request.headers.get('accept') && event.request.headers.get('accept').includes('text/html'))) {
          return caches.match(url.pathname === '/chinese.html' ? '/chinese.html' : (url.pathname === '/news.html' ? '/news.html' : '/'));
        }
        return new Response('', { status: 404, statusText: 'Offline' });
      });
    })
  );
});
