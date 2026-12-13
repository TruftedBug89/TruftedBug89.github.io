// Only allowlisted non-identifying fields from nested reposted originals reach the Pages artifact.
const handle = /^\w{1,15}$/;
const numeric = value => typeof value === 'string' && /^\d+$/.test(value);
const tcoPattern = /^https?:\/\/t\.co\/\w+\/?$/i;
const xDomainPattern = /^https?:\/\/(?:[\w-]+\.)*(?:x|twitter)\.com\//i;
const pbsMediaPattern = /^https:\/\/pbs\.twimg\.com\/[\w./?=&%-]+$/i;
const twimgVideoPattern = /^https:\/\/(?:video|pbs)\.twimg\.com\/[\w./?=&%-]+$/i;

function toHttps(url) {
  return typeof url === 'string' ? url.trim().replace(/^http:\/\//i, 'https://') : '';
}

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function standalone(post) {
  return post && !post.is_quote_status && !post.quoted_status_id_str && !post.quote &&
    !post.in_reply_to && !post.in_reply_to_user_id && !post.in_reply_to_screen_name;
}

function dimsFor(m) {
  const out = {};
  const w = Number(m?.width ?? m?.original_info?.width ?? m?.sizes?.large?.w);
  const h = Number(m?.height ?? m?.original_info?.height ?? m?.sizes?.large?.h);
  if (Number.isFinite(w) && w > 0) out.width = Math.round(w);
  if (Number.isFinite(h) && h > 0) out.height = Math.round(h);
  return out;
}

function bestMp4Stream(m) {
  const direct = typeof m?.url === 'string' && /\.mp4(?:\?|$)/i.test(m.url) ? [{ url: m.url, bitrate: 1 }] : [];
  const pools = [
    m?.video_info?.streams,
    m?.video_info?.variants,
    m?.videoInfo?.streams,
    m?.videoInfo?.variants,
    m?.streams,
    m?.variants,
    direct
  ];
  let best = null;
  let bestBitrate = -1;
  for (const list of pools) {
    if (!Array.isArray(list)) continue;
    for (const item of list) {
      const url = toHttps(item?.url);
      if (!twimgVideoPattern.test(url)) continue;
      const mime = String(item?.content_type || item?.contentType || '').toLowerCase();
      if (mime && mime !== 'video/mp4') continue;
      if (!mime && !/\.mp4(?:\?|$)/i.test(url)) continue;
      const bitrate = Number(item?.bitrate) || 0;
      if (bitrate >= bestBitrate) {
        bestBitrate = bitrate;
        best = url;
      }
    }
  }
  return best;
}

function extractMedia(post) {
  const sources = [
    post?.media,
    post?.extended_entities?.media,
    post?.extendedEntities?.media,
    post?.entities?.media
  ];
  const byKey = new Map();
  const seenUrls = new Set();
  const mediaShortUrls = new Set();

  for (const list of sources) {
    if (!Array.isArray(list)) continue;
    for (const m of list) {
      if (!m || typeof m !== 'object') continue;
      if (typeof m.url === 'string' && tcoPattern.test(m.url.trim())) {
        mediaShortUrls.add(m.url.trim());
      }
      const rawType = String(m.type || '').toLowerCase();
      const rawImage = toHttps(m.media_url_https || m.media_url ||
        (typeof m.url === 'string' && /^https?:\/\/pbs\.twimg\.com\//i.test(m.url) ? m.url : ''));
      const preview = pbsMediaPattern.test(rawImage) ? rawImage : '';
      const stream = bestMp4Stream(m);
      const dims = dimsFor(m);
      const alt = typeof m.ext_alt_text === 'string' && m.ext_alt_text.trim()
        ? m.ext_alt_text.trim()
        : (typeof m.alt_text === 'string' && m.alt_text.trim() ? m.alt_text.trim() : '');

      let item = null;
      if ((rawType === 'video' || rawType === 'animated_gif' || stream) && stream) {
        item = {
          type: rawType === 'animated_gif' ? 'gif' : 'video',
          url: stream,
          ...(preview ? { preview } : {}),
          ...dims
        };
      } else if (preview) {
        item = {
          type: 'photo',
          url: preview,
          ...dims,
          ...(alt ? { alt } : {})
        };
      }
      if (!item) continue;

      const mediaKey = m.id_str || m.id || m.media_key ? String(m.id_str || m.id || m.media_key) : '';
      const dedupeKey = mediaKey || (preview || item.url).split('?')[0];
      if (byKey.has(dedupeKey)) {
        const prev = byKey.get(dedupeKey);
        if (prev.type === 'photo' && item.type !== 'photo') {
          byKey.set(dedupeKey, item);
          seenUrls.add(item.url);
        }
        continue;
      }
      const basePreview = preview ? preview.split('?')[0] : '';
      const baseItem = item.url.split('?')[0];
      if ((basePreview && seenUrls.has(basePreview)) || seenUrls.has(baseItem)) continue;

      byKey.set(dedupeKey, item);
      if (basePreview) seenUrls.add(basePreview);
      seenUrls.add(baseItem);
    }
  }

  return { media: [...byKey.values()], mediaShortUrls };
}

function linkLabel(url, display) {
  if (typeof display === 'string' && display.trim() && !tcoPattern.test(display.trim())) {
    return display.trim();
  }
  try {
    const parsed = new URL(url);
    const path = parsed.pathname === '/' ? '' : parsed.pathname;
    const raw = parsed.hostname.replace(/^www\./, '') + path;
    return raw.length > 52 ? raw.slice(0, 49) + '...' : raw;
  } catch {
    return url;
  }
}

function collectLinks(post, sourceStatusUrl, mediaShortUrls) {
  const rawEntries = [
    ...(Array.isArray(post?.entities?.urls) ? post.entities.urls : []),
    ...(Array.isArray(post?.urls) ? post.urls : [])
  ];
  const links = [];
  const seen = new Set();
  const shortMap = new Map();

  for (const entry of rawEntries) {
    let target = '';
    let shortUrl = '';
    let display = '';

    if (typeof entry === 'string') {
      target = entry.trim();
    } else if (entry && typeof entry === 'object') {
      target = String(entry.expanded_url || entry.expandedUrl || entry.url || '').trim();
      shortUrl = String(entry.url || '').trim();
      display = String(entry.display_url || entry.displayUrl || '').trim();
    } else {
      return null;
    }

    if (!target) continue;
    if (xDomainPattern.test(target)) {
      if (target.startsWith(sourceStatusUrl + '/')) {
        if (shortUrl && tcoPattern.test(shortUrl)) mediaShortUrls.add(shortUrl);
        continue;
      }
      return null;
    }

    if (shortUrl && tcoPattern.test(shortUrl)) {
      if (tcoPattern.test(target)) continue;
      shortMap.set(shortUrl, target);
    }

    if (!/^https?:\/\//i.test(target) || tcoPattern.test(target)) continue;
    if (!seen.has(target)) {
      seen.add(target);
      links.push({ url: target, label: linkLabel(target, display) });
    }
  }

  return { links, shortMap };
}

function cleanPostText(rawText, mediaShortUrls, shortMap, hasMedia) {
  let cleaned = typeof rawText === 'string' ? rawText : '';
  for (const [shortUrl, expanded] of shortMap) {
    cleaned = cleaned.replace(new RegExp(escapeRegExp(shortUrl), 'g'), expanded);
  }
  for (const shortUrl of mediaShortUrls) {
    cleaned = cleaned.replace(new RegExp('\\s*' + escapeRegExp(shortUrl), 'g'), '');
  }
  if (hasMedia) {
    cleaned = cleaned.replace(/(?:\s+https?:\/\/t\.co\/\w+\/?)+$/i, '');
  }
  return cleaned.trim();
}

function sourceStory(post, owner, wrapperId) {
  if (!standalone(post) || post.retweeted_tweet || !numeric(post.tweet_id) ||
      post.tweet_id === wrapperId) return null;
  const author = post.user;
  if (!numeric(author?.id) || author.id === owner.id || author.protected || author.is_protected ||
      typeof author.screen_name !== 'string' || !handle.test(author.screen_name) ||
      typeof author.name !== 'string' || !author.name.trim()) return null;

  const rawText = post.full_text || post.text;
  const date = post.created_at_datetime || post.created_at;
  if (typeof rawText !== 'string' || !Number.isFinite(Date.parse(date))) return null;

  const sourceStatusUrl = 'https://x.com/' + author.screen_name + '/status/' + post.tweet_id;
  const { media, mediaShortUrls } = extractMedia(post);
  const linkResult = collectLinks(post, sourceStatusUrl, mediaShortUrls);
  if (!linkResult) return null;

  const text = cleanPostText(rawText, mediaShortUrls, linkResult.shortMap, media.length > 0);
  if (!text && media.length === 0 && linkResult.links.length === 0) return null;

  // Scan original material + extracted fields so no curator handle, ID, or wrapper ID ever leaks.
  const material = JSON.stringify([
    text,
    rawText,
    author.name,
    author.screen_name,
    media,
    linkResult.links,
    post.urls,
    post.entities,
    post.extended_entities,
    post.extendedEntities,
    post.user_mentions,
    post.media
  ]).normalize('NFKC').toLowerCase();

  if ([owner.screen_name.toLowerCase(), owner.id, wrapperId].some(value => material.includes(value))) {
    return null;
  }

  return {
    key: post.tweet_id,
    story: {
      text,
      published: new Date(date).toISOString(),
      media,
      ...(linkResult.links.length ? { links: linkResult.links } : {})
    }
  };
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
    const entry = sourceStory(wrapper.retweeted_tweet, owner, wrapper.tweet_id);
    if (entry && !stories.has(entry.key)) stories.set(entry.key, entry.story);
  }
  return [...stories.values()];
}
