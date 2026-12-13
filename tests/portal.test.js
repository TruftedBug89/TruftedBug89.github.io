import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { collect } from '../.github/news/reposts.mjs';

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');

test('home has four real destinations and both new pages resolve local assets', () => {
  const home = read('index.html');
  const feed = read('news.html');
  assert.deepEqual([...home.matchAll(/<a href="([^"]+)"/g)].map(m => m[1]), [
    'chinese.html', 'news.html', 'https://github.com/TruftedBug89', 'https://lite-benchmarks.netlify.app/'
  ]);
  assert.ok(!home.includes('Daily AI News'));
  assert.ok(home.includes('My Feed'));
  assert.ok(feed.includes('My Feed'));
  for (const html of [home, feed]) {
    assert.ok(html.includes('href="favicon.svg"'));
    for (const [, path] of html.matchAll(/(?:src|href)="([^"]+\.(?:css|js|html|svg))"/g)) assert.ok(read(path));
  }
  assert.equal(JSON.parse(read('manifest.json')).start_url, '/chinese.html');
  assert.deepEqual(JSON.parse(read('news.json')).stories, []);
});

const owner = { id: '99887766', screen_name: 'secret_curator' };
const author = { id: '23456', screen_name: 'lab', name: 'Research Lab', profile_image_url_https: 'https://pbs.twimg.com/profile_images/1/avatar.jpg' };
const post = { tweet_id: '12345', user: author, text: 'Model release', created_at: '2026-01-03T00:00:00Z' };
const wrapper = { tweet_id: '44444', user: owner, text: 'private wrapper', retweeted_tweet: post };

test('TwexAPI requests only native reposts, hides poster attribution, and extracts photos, videos and links', async () => {
  const richPost = {
    tweet_id: '78901',
    user: author,
    full_text: 'Clip + gallery demo https://t.co/ext123 https://t.co/media99',
    created_at: '2026-01-04T12:00:00Z',
    entities: {
      urls: [
        { url: 'https://t.co/ext123', expanded_url: 'https://arxiv.org/abs/2601.00001', display_url: 'arxiv.org/abs/2601.00001' }
      ],
      media: [
        { id_str: 'm1', type: 'photo', url: 'https://t.co/media99', media_url_https: 'https://pbs.twimg.com/media/low_only.jpg' }
      ]
    },
    media: [
      { id_str: 'm1', type: 'photo', url: 'https://t.co/media99', media_url_https: 'https://pbs.twimg.com/media/one.jpg', width: 1200, height: 800, ext_alt_text: 'Chart' },
      { id_str: 'm2', type: 'photo', url: 'https://t.co/media99', media_url_https: 'https://pbs.twimg.com/media/two.jpg', width: 900, height: 900 },
      {
        id_str: 'm3',
        type: 'video',
        url: 'https://t.co/media99',
        media_url_https: 'https://pbs.twimg.com/ext_tw_video_thumb/3/img/poster.jpg',
        width: 1280,
        height: 720,
        video_info: {
          streams: [
            { bitrate: 320000, content_type: 'video/mp4', url: 'https://video.twimg.com/ext_tw_video/3/pu/vid/320p.mp4' },
            { bitrate: 2176000, content_type: 'video/mp4', url: 'https://video.twimg.com/ext_tw_video/3/pu/vid/720p.mp4' },
            { content_type: 'application/x-mpegURL', url: 'https://video.twimg.com/ext_tw_video/3/pu/pl/master.m3u8' }
          ]
        }
      },
      {
        id_str: 'm4',
        type: 'animated_gif',
        url: 'https://t.co/media99',
        media_url_https: 'https://pbs.twimg.com/tweet_video_thumb/4.jpg',
        video_info: {
          variants: [
            { bitrate: 0, content_type: 'video/mp4', url: 'https://video.twimg.com/tweet_video/loop.mp4' }
          ]
        }
      }
    ]
  };
  const pureVideoPost = {
    tweet_id: '78902',
    user: author,
    text: 'https://t.co/vidonly',
    created_at: '2026-01-05T08:30:00Z',
    media: [{
      id_str: 'v9',
      type: 'video',
      url: 'https://t.co/vidonly',
      media_url_https: 'https://pbs.twimg.com/ext_tw_video_thumb/9/img/thumb.jpg',
      video_info: { streams: [{ bitrate: 832000, content_type: 'video/mp4', url: 'https://video.twimg.com/ext_tw_video/9/clip.mp4' }] }
    }]
  };

  const stories = await collect(async query => {
    assert.deepEqual(query, { searchTerms: ['from:secret_curator filter:nativeretweets'], sortBy: 'Latest' });
    return {
      code: 200,
      data: [
        wrapper,
        wrapper,
        { ...wrapper, tweet_id: '44445', retweeted_tweet: richPost },
        { ...wrapper, tweet_id: '44446', retweeted_tweet: pureVideoPost },
        post,
        { ...wrapper, user: author },
        { ...wrapper, is_quote_status: true },
        { ...wrapper, retweeted_tweet: null }
      ]
    };
  }, '@Secret_Curator');

  assert.equal(stories.length, 3);
  for (const s of stories) {
    assert.equal('author' in s, false);
    assert.equal('handle' in s, false);
    assert.equal('avatar' in s, false);
    assert.equal('url' in s, false);
  }
  assert.deepEqual(stories[0], { text: 'Model release', published: '2026-01-03T00:00:00.000Z', media: [] });
  assert.equal(stories[1].text, 'Clip + gallery demo https://arxiv.org/abs/2601.00001');
  assert.deepEqual(stories[1].links, [{ url: 'https://arxiv.org/abs/2601.00001', label: 'arxiv.org/abs/2601.00001' }]);
  assert.deepEqual(stories[1].media, [
    { type: 'photo', url: 'https://pbs.twimg.com/media/one.jpg', width: 1200, height: 800, alt: 'Chart' },
    { type: 'photo', url: 'https://pbs.twimg.com/media/two.jpg', width: 900, height: 900 },
    {
      type: 'video',
      url: 'https://video.twimg.com/ext_tw_video/3/pu/vid/720p.mp4',
      preview: 'https://pbs.twimg.com/ext_tw_video_thumb/3/img/poster.jpg',
      width: 1280,
      height: 720
    },
    {
      type: 'gif',
      url: 'https://video.twimg.com/tweet_video/loop.mp4',
      preview: 'https://pbs.twimg.com/tweet_video_thumb/4.jpg'
    }
  ]);
  assert.equal(stories[2].text, '');
  assert.equal(stories[2].media[0].type, 'video');
});

test('reject self-reposts, mentions, profile links, quotes, replies, media leaks and protected sources', async () => {
  for (const extra of [
    { user: owner },
    { text: '@SECRET_CURATOR' },
    { text: owner.id },
    { text: wrapper.tweet_id },
    { urls: ['https://x.com/secret_curator'] },
    { urls: ['https://x.com/someone'] },
    { quote: {} },
    { in_reply_to: '123' },
    { is_quote_status: true },
    { user: null },
    { user: { ...author, protected: true } },
    { media: [{ id_str: '1', type: 'photo', media_url_https: 'https://pbs.twimg.com/media/ok.jpg', ext_alt_text: 'by secret_curator' }] }
  ]) {
    const data = [{ ...wrapper, retweeted_tweet: { ...post, ...extra } }];
    assert.deepEqual(await collect(async () => ({ data }), owner.screen_name), []);
  }
});

test('provider errors stop publication and invalid handles never reach search', async () => {
  for (const result of [{ code: 429, data: [] }, {}, null]) {
    await assert.rejects(collect(async () => result, owner.screen_name), /Invalid search/);
  }
  await assert.rejects(collect(() => assert.fail(), 'abc OR xyz'), /Invalid account/);
});

test('news frontend renders media and hides poster attribution safely', async () => {
  const makeNode = (tag) => ({
    tagName: tag.toUpperCase(),
    className: '',
    children: [],
    style: { setProperty() {} },
    setAttribute() {},
    addEventListener() {},
    append(...items) { this.children.push(...items.map(i => typeof i === 'string' ? { textContent: i } : i)); },
    replaceChildren(...items) { this.children = items; }
  });
  const section = makeNode('section');
  const feedData = {
    stories: [{
      text: 'See https://example.org/paper and watch',
      published: '2026-01-04T12:00:00.000Z',
      links: [{ url: 'https://example.org/paper', label: 'example.org/paper' }],
      media: [
        { type: 'photo', url: 'https://pbs.twimg.com/media/pic.jpg', alt: 'Pic' },
        { type: 'video', url: 'https://video.twimg.com/v/clip.mp4', preview: 'https://pbs.twimg.com/thumb/p.jpg' },
        { type: 'gif', url: 'https://video.twimg.com/g/loop.mp4' }
      ]
    }]
  };
  let pending;
  const ctx = {
    window: {},
    matchMedia: () => ({ matches: true }),
    fetch: () => (pending = Promise.resolve({ ok: true, json: async () => feedData })),
    document: {
      body: makeNode('body'),
      querySelector: s => s === 'section' ? section : null,
      createElement: makeNode,
      createTextNode: text => ({ textContent: text })
    }
  };
  runInNewContext(read('js/news.js'), ctx);
  await pending;
  await new Promise(r => setImmediate(r));
  assert.equal(section.children.length, 1);
  const serialized = JSON.stringify(section.children[0]);
  assert.ok(serialized.includes('https://pbs.twimg.com/media/pic.jpg'));
  assert.ok(serialized.includes('https://video.twimg.com/v/clip.mp4'));
  assert.ok(serialized.includes('https://video.twimg.com/g/loop.mp4'));
  assert.ok(serialized.includes('https://example.org/paper'));
  assert.ok(!serialized.includes('x.com'));
});

test('lazy vocabulary modules work in reverse load order and completed decks survive review', () => {
  const context = {
    Utils: { showToast: message => assert.match(message, /caught up/) },
    SM2: {
      loadCards: () => [{ id: 1 }],
      generateSession: () => ({ cards: [] }),
      saveCards: () => assert.fail('Unexpected deck replacement')
    }
  };
  context.window = context;
  runInNewContext(read('js/lazy-loader.js'), context);
  for (const file of [...context.LazyLoader.componentFiles.vocabulary].reverse()) {
    runInNewContext(read(file), context);
  }
  const learner = context.VocabularyLearner;
  for (const key of ['rateCard', 'showCurrentCard', 'showWordBrowser']) assert.equal(typeof learner[key], 'function');
  learner.getWordsForLevel = () => [{ id: 1 }];
  learner.startReviewSession();
  assert.equal(learner.sessionCards.length, 0);
});
