// Only original publications can cross the boundary into the Pages artifact.
export function repostIds(timeline, ownerId) {
  const ids = new Set();
  for (const post of timeline.data ?? []) {
    if (post.author_id !== ownerId) continue;
    const source = post.referenced_tweets?.find(ref => ref.type === 'retweeted');
    if (source && /^\d+$/.test(source.id)) ids.add(source.id);
  }
  return [...ids].slice(0, 30);
}

export function publicStories(ids, originals, owner) {
  if (!owner?.username || !owner.id) throw Error('Missing account metadata');
  const posts = new Map(originals.data?.map(post => [post.id, post]));
  const authors = new Map(originals.includes?.users?.map(user => [user.id, user]));
  const stories = [];
  for (const id of ids) {
    const post = posts.get(id);
    const author = authors.get(post?.author_id);
    if (!author || author.id === owner.id || author.protected || post.referenced_tweets?.length) continue;
    if (!/^\w{1,15}$/.test(author.username) || !author.name || !Number.isFinite(Date.parse(post.created_at))) continue;
    const text = post.note_tweet?.text || post.text;
    if (!text?.trim()) continue;
    const avatar = /^https:\/\/pbs\.twimg\.com\/profile_images\/[\w./-]+$/.test(author.profile_image_url)
      ? author.profile_image_url : null;
    const story = {
      text, author: author.name, handle: author.username, avatar,
      published: post.created_at, url: 'https://x.com/' + author.username + '/status/' + id
    };
    // Drop the whole entry if it might point back to the curator.
    const material = JSON.stringify([story, post.entities, post.note_tweet?.entities])
      .normalize('NFKC').toLowerCase();
    if (material.includes(owner.username.toLowerCase()) || material.includes(owner.id)) continue;
    if (post.entities?.urls?.some(link => /^https?:\/\/(?:[\w-]+\.)*(?:x|twitter)\.com\//i.test(link.expanded_url)
      && !link.expanded_url.startsWith(story.url + '/'))) continue;
    stories.push(story);
  }
  return stories;
}

export async function collect(read, ownerId) {
  if (!/^\d+$/.test(ownerId)) throw Error('Invalid account configuration');
  const timeline = await read('users/' + ownerId + '/tweets', {
    max_results: '50', exclude: 'replies', expansions: 'author_id',
    'tweet.fields': 'author_id,referenced_tweets'
  });
  const ids = repostIds(timeline, ownerId);
  if (!ids.length) return [];
  const owner = timeline.includes?.users?.find(user => user.id === ownerId);
  const originals = await read('tweets', {
    ids: ids.join(','), expansions: 'author_id',
    'tweet.fields': 'author_id,created_at,entities,note_tweet,referenced_tweets',
    'user.fields': 'profile_image_url,protected'
  });
  return publicStories(ids, originals, owner);
}
