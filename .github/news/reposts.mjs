// Only allowlisted fields from the nested original can reach the Pages artifact.
const handle = /^\w{1,15}$/;
const numeric = value => typeof value === 'string' && /^\d+$/.test(value);

function standalone(post) {
  return post && !post.is_quote_status && !post.quoted_status_id_str && !post.quote &&
    !post.in_reply_to && !post.in_reply_to_user_id && !post.in_reply_to_screen_name;
}

function sourceStory(post, owner, wrapperId) {
  if (!standalone(post) || post.retweeted_tweet || !numeric(post.tweet_id) ||
      post.tweet_id === wrapperId) return;
  const author = post.user;
  if (!numeric(author?.id) || author.id === owner.id || author.protected || author.is_protected ||
      typeof author.screen_name !== 'string' || !handle.test(author.screen_name) ||
      typeof author.name !== 'string' || !author.name.trim()) return;
  const text = post.full_text || post.text;
  const date = post.created_at_datetime || post.created_at;
  if (typeof text !== 'string' || !text.trim() || !Number.isFinite(Date.parse(date))) return;

  const url = 'https://x.com/' + author.screen_name + '/status/' + post.tweet_id;
  const image = author.profile_image_url_https || author.profile_image_url;
  const avatar = typeof image === 'string' && /^https:\/\/pbs\.twimg\.com\/profile_images\/[\w./-]+$/.test(image)
    ? image : null;
  const story = { text, author: author.name, handle: author.screen_name, avatar,
    published: new Date(date).toISOString(), url };
  const material = JSON.stringify([story, post.urls, post.entities, post.user_mentions, post.media])
    .normalize('NFKC').toLowerCase();
  if ([owner.screen_name.toLowerCase(), owner.id, wrapperId].some(value => material.includes(value))) return;
  for (const link of post.urls ?? []) {
    if (typeof link !== 'string' || (/^https?:\/\/(?:[\w-]+\.)*(?:x|twitter)\.com\//i.test(link)
      && !link.startsWith(url + '/'))) return;
  }
  return story;
}

export async function collect(read, account) {
  const username = account.trim().replace(/^@/, '').toLowerCase();
  if (!handle.test(username)) throw Error('Invalid account configuration');
  const result = await read({
    searchTerms: ['from:' + username + ' filter:nativeretweets'],
    sortBy: 'Latest'
  });
  if ((result?.code != null && result.code !== 200) || !Array.isArray(result?.data)) {
    throw Error('Invalid search response');
  }
  const stories = new Map();
  for (const wrapper of result.data) {
    const owner = wrapper?.user;
    if (!standalone(wrapper) || !numeric(wrapper.tweet_id) || !numeric(owner?.id) ||
        owner.screen_name?.toLowerCase() !== username) continue;
    const story = sourceStory(wrapper.retweeted_tweet, owner, wrapper.tweet_id);
    if (story) stories.set(story.url, story);
  }
  return [...stories.values()];
}
