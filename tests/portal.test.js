import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { collect } from '../.github/news/reposts.mjs';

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

const owner = {id: '99887766', screen_name: 'secret_curator'};
const author = {id: '23456', screen_name: 'lab', name: 'Research Lab'};
const post = {tweet_id: '12345', user: author, text: 'Model release', created_at: '2026-01-03T00:00:00Z'};
const wrapper = {tweet_id: '44444', user: owner, text: 'private wrapper', retweeted_tweet: post};

test('TwexAPI requests only native reposts and publishes unique originals', async () => {
  const stories = await collect(async query => {
    assert.deepEqual(query, {searchTerms:['from:secret_curator filter:nativeretweets'], sortBy:'Latest'});
    return {code:200, data:[wrapper, wrapper, post, {...wrapper, user:author},
      {...wrapper, is_quote_status:true}, {...wrapper, retweeted_tweet:null}]};
  }, '@Secret_Curator');
  assert.deepEqual(stories, [{author:author.name, handle:author.screen_name, avatar:null,
    published:'2026-01-03T00:00:00.000Z', text:post.text, url:'https://x.com/lab/status/12345'}]);
});

test('reject self-reposts, mentions, profile links, quotes, replies and protected sources', async () => {
  for (const extra of [{user:owner}, {text:'@SECRET_CURATOR'}, {text:owner.id}, {text:wrapper.tweet_id},
    {urls:['https://x.com/secret_curator']}, {urls:['https://x.com/someone']}, {quote:{}},
    {in_reply_to:'123'}, {is_quote_status:true}, {user:null}, {user:{...author,protected:true}}]) {
    const data = [{...wrapper, retweeted_tweet:{...post,...extra}}];
    assert.deepEqual(await collect(async () => ({data}), owner.screen_name), []);
  }
});

test('provider errors stop publication and invalid handles never reach search', async () => {
  for (const result of [{code:429,data:[]}, {}, null]) {
    await assert.rejects(collect(async () => result, owner.screen_name), /Invalid search/);
  }
  await assert.rejects(collect(() => assert.fail(), 'abc OR xyz'), /Invalid account/);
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
