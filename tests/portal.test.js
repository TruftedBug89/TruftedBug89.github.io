import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { collect, publicStories } from '../.github/news/reposts.mjs';

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');

test('home has four real destinations and both new pages resolve local assets', () => {
  const home = read('index.html');
  assert.deepEqual([...home.matchAll(/<a href="([^"]+)"/g)].map(m => m[1]), [
    'chinese.html', 'news.html', 'https://github.com/TruftedBug89', 'https://lite-benchmarks.netlify.app/'
  ]);
  for (const html of [home, read('news.html')]) {
    for (const [, path] of html.matchAll(/(?:src|href)="([^"]+\.(?:css|js|html))"/g)) assert.ok(read(path));
  }
  assert.equal(JSON.parse(read('manifest.json')).start_url, '/chinese.html');
  assert.deepEqual(JSON.parse(read('news.json')).stories, []);
});

const owner = {id: '99887766', username: 'secret_curator'};
const author = {id: '23456', username: 'lab', name: 'Research Lab'};
const post = {id: '12345', author_id: author.id, text: 'Model release', created_at: '2026-01-03T00:00:00Z'};

test('reposts publish only the original source, never the curator or wrapper metadata', async () => {
  const wrapper = {id: '44444', author_id: owner.id, text: 'private wrapper',
    referenced_tweets: [{type: 'retweeted', id: post.id}]};
  const timeline = {data: [wrapper, wrapper, {...wrapper, referenced_tweets: []},
    {...wrapper, referenced_tweets: [{type:'quoted', id:'42'}]}], includes:{users:[owner]}};
  const stories = await collect(async (path, params) => {
    if (path === 'tweets') {
      assert.equal(params.ids, post.id);
      return {data:[post], includes:{users:[author]}};
    }
    assert.equal(params.exclude, 'replies');
    return timeline;
  }, owner.id);
  assert.deepEqual(stories, [{author:author.name, handle:author.username, avatar:null,
    published:post.created_at, text:post.text, url:'https://x.com/lab/status/12345'}]);
});

test('reject self-reposts, mentions, profile links, quotes, missing authors and protected sources', () => {
  for (const extra of [{author_id:owner.id}, {text:'@SECRET_CURATOR'}, {text:owner.id},
    {entities:{urls:[{expanded_url:'https://x.com/secret_curator'}]}},
    {referenced_tweets:[{type:'quoted'}]}, {author_id:'missing'}]) {
    assert.deepEqual(publicStories([post.id], {data:[{...post,...extra}], includes:{users:[owner,author]}}, owner), []);
  }
  assert.deepEqual(publicStories([post.id], {data:[post], includes:{users:[{...author,protected:true}]}}, owner), []);
  assert.throws(() => publicStories([post.id], {}, undefined));
});

test('lazy vocabulary modules work in reverse load order and completed decks survive review', () => {
  const context = { Utils: {showToast: message => assert.match(message, /caught up/)},
    SM2: {loadCards: () => [{id:1}], generateSession: () => ({cards:[]}),
      saveCards: () => assert.fail('Unexpected deck replacement')} };
  context.window = context;
  runInNewContext(read('js/lazy-loader.js'), context);
  for (const file of [...context.LazyLoader.componentFiles.vocabulary].reverse()) {
    runInNewContext(read(file), context);
  }
  const learner = context.VocabularyLearner;
  for (const key of ['rateCard','showCurrentCard','showWordBrowser']) assert.equal(typeof learner[key], 'function');
  learner.getWordsForLevel = () => [{id:1}];
  learner.startReviewSession();
  assert.equal(learner.sessionCards.length, 0);
});
