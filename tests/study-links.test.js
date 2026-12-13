import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const html = read('chinese.html');
const shortcuts = JSON.parse(read('manifest.json')).shortcuts;

test('all study shortcuts open matching desktop and phone exercises', () => {
  const nav = {};
  const location = {hash:'', search:'', replace(url) { this.target = url; }};
  const context = {
    document: {
      addEventListener() {},
      getElementById(id) { return id === 'main-nav' ? nav : html.includes('id="' + id + '"'); }
    },
    location, navigator:{maxTouchPoints:1}, i18n:{t:key=>key},
    window:{matchMedia:q=>({matches:q.includes('max-width')})}
  };
  for (const file of ['app','study-start','study-controls','study-dialogs']) {
    assert.ok(html.includes('src="js/' + file + '.js"'));
    assert.ok(read('sw.js').includes('/js/' + file + '.js'));
    runInNewContext(read('js/' + file + '.js'), context);
  }
  const app = context.window.App;
  app.populateDesktopNav();
  for (const {url} of shortcuts) {
    location.hash = url.slice(url.indexOf('#'));
    const name = location.hash.slice('#module-'.length);
    assert.ok(nav.innerHTML.includes('href="' + location.hash + '"'));
    assert.equal(app.routeModule(), name);
    runInNewContext(html.split('<script>')[1].split('</script>')[0], context);
    assert.equal(location.target, 'mobile/#' + (name === 'vocabulary' ? 'vocab' : name));
    location.hash = '#' + name;
    assert.equal(app.routeModule(), name);
  }
  location.hash = '';
  app.currentModule = 'reading';
  app.navigateTo = name => { app.currentModule = name; };
  app.restoreRoute();
  assert.equal(app.currentModule, 'dashboard');
  location.hash = '#cookies';
  assert.equal(app.routeModule(), null);
});

test('policy points to the document and dynamic review stats have a single grid', () => {
  assert.ok(read('components/consent-ui.js').includes('href="legal/cookies.html"'));
  assert.ok(read('legal/cookies.html').includes('../css/edition.css'));
  assert.ok(read('legal/privacy.html').includes('../js/appearance.js'));
  assert.ok(read('legal/terms.html').includes('href="../chinese.html"'));
  assert.ok(html.includes('<div id="review-stats"></div>'));
  assert.ok(read('components/dashboard.js').includes('class="review-stats-grid"'));
});

test('mobile separates main-menu back link from studio logo and links directly to desktop study page', () => {
  const mobileHtml = read('mobile/index.html');
  assert.ok(mobileHtml.includes('class="topbar-back" href="../"'));
  assert.ok(mobileHtml.includes('class="topbar-brand" data-act="tab:home"'));
  assert.ok(read('mobile/app.js').includes("'../chinese.html?desktop=1'"));
  assert.ok(!read('mobile/app.js').includes("'../index.html?desktop=1'"));
});

test('WordOfTheDay filters broken placeholder entries and parses HSK3 string examples', () => {
  const container = { innerHTML: '', querySelector() { return null; } };
  const ctx = {
    window: {
      HSK1: {
        words: [
          { character: '訡', pinyin: '?', meaning: '訡', hsk: 1, examples: [{ cn: '', en: '' }] }
        ]
      },
      HSK3: {
        words: [
          { character: '起', pinyin: 'qǐ', meaning: 'to get up', hsk: 3, examples: ['我七点起床。 - I get up at 7.'] }
        ]
      }
    },
    document: { getElementById: id => id === 'word-of-the-day' ? container : null },
    Utils: { escapeHtml: s => String(s) }
  };
  ctx.window.VocabularyData = null;
  runInNewContext(read('components/word-of-the-day.js') + '; this.WordOfTheDay = WordOfTheDay;', ctx);
  ctx.WordOfTheDay.init();
  assert.ok(container.innerHTML.includes('起'));
  assert.ok(container.innerHTML.includes('我七点起床。'));
  assert.ok(!container.innerHTML.includes('訡'));
});
