(() => {
  const feed = document.querySelector('section');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const animate = window.gsap && !reduceMotion;
  if (animate) gsap.from('header', { y: 18, opacity: 0, duration: .65, ease: 'power3.out' });

  const mediaUrlOk = url => typeof url === 'string' && /^https:\/\/(?:pbs|video)\.twimg\.com\/[\w./?=&%-]+$/i.test(url);
  const externalUrlOk = url => typeof url === 'string' && /^https?:\/\//i.test(url) &&
    !/^https?:\/\/(?:(?:[\w-]+\.)*(?:x|twitter)\.com|t\.co)\//i.test(url);

  let lightbox = null;
  let lightboxImg = null;

  function openLightbox(src, alt) {
    if (!mediaUrlOk(src)) return;
    if (!lightbox) {
      lightbox = document.createElement('dialog');
      lightbox.className = 'feed-lightbox';
      lightbox.setAttribute('aria-label', 'Image preview');
      const closeBtn = document.createElement('button');
      closeBtn.type = 'button';
      closeBtn.className = 'feed-lightbox__close';
      closeBtn.setAttribute('aria-label', 'Close image preview');
      closeBtn.textContent = '×';
      closeBtn.addEventListener('click', () => lightbox.close());
      lightboxImg = document.createElement('img');
      lightboxImg.referrerPolicy = 'no-referrer';
      lightbox.append(closeBtn, lightboxImg);
      lightbox.addEventListener('click', event => {
        if (event.target === lightbox) lightbox.close();
      });
      document.body.append(lightbox);
    }
    lightboxImg.src = src;
    lightboxImg.alt = alt || '';
    if (typeof lightbox.showModal === 'function') lightbox.showModal();
  }

  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text != null) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function buildText(text, allowedLinks) {
    const allowedSet = new Set((allowedLinks || []).map(l => l.url).filter(externalUrlOk));
    const p = element('p', null, 'feed-text');
    const urlPattern = /https?:\/\/[^\s<>()]+/g;
    let cursor = 0;
    for (const match of text.matchAll(urlPattern)) {
      const idx = match.index;
      if (idx > cursor) p.append(document.createTextNode(text.slice(cursor, idx)));
      const raw = match[0];
      const clean = raw.replace(/[.,!?;:)\]]+$/, '');
      const trail = raw.slice(clean.length);
      if (allowedSet.has(clean) || externalUrlOk(clean)) {
        const a = element('a', clean.replace(/^https?:\/\//i, ''), 'feed-inline-link');
        a.href = clean;
        a.target = '_blank';
        a.rel = 'noreferrer';
        p.append(a);
        if (trail) p.append(document.createTextNode(trail));
      } else {
        p.append(document.createTextNode(raw));
      }
      cursor = idx + raw.length;
    }
    if (cursor < text.length) p.append(document.createTextNode(text.slice(cursor)));
    return p;
  }

  function buildMediaGallery(items) {
    const valid = items.filter(m => m && (m.type === 'photo' || m.type === 'video' || m.type === 'gif') && mediaUrlOk(m.url));
    if (!valid.length) return null;

    const grid = document.createElement('div');
    const countClass = valid.length === 1 ? 'single' : (valid.length === 2 ? 'two' : (valid.length === 3 ? 'three' : 'grid'));
    grid.className = 'feed-media feed-media--' + countClass;

    for (const item of valid) {
      const fig = document.createElement('figure');
      fig.className = 'feed-media__item feed-media__item--' + item.type;
      if (item.width && item.height && valid.length === 1) {
        fig.style.setProperty('--media-ratio', item.width + ' / ' + item.height);
      }

      if (item.type === 'photo') {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'feed-media__zoom';
        btn.setAttribute('aria-label', item.alt ? 'Enlarge image: ' + item.alt : 'Enlarge image');
        const img = document.createElement('img');
        img.src = item.url;
        img.loading = 'lazy';
        img.decoding = 'async';
        img.referrerPolicy = 'no-referrer';
        img.alt = typeof item.alt === 'string' ? item.alt : '';
        btn.append(img);
        btn.addEventListener('click', () => openLightbox(item.url, img.alt));
        fig.append(btn);
      } else {
        const video = document.createElement('video');
        video.src = item.url;
        video.playsInline = true;
        video.controls = true;
        video.preload = 'metadata';
        if (mediaUrlOk(item.preview)) video.poster = item.preview;
        if (item.type === 'gif') {
          video.loop = true;
          video.muted = true;
          video.autoplay = !reduceMotion;
          const badge = element('span', 'GIF', 'feed-media__badge');
          fig.append(badge);
        }
        fig.append(video);
      }

      grid.append(fig);
    }

    return grid;
  }

  function buildLinks(links, bodyText) {
    if (!Array.isArray(links) || !links.length) return null;
    const extras = links.filter(l => l && externalUrlOk(l.url) && !bodyText.includes(l.url));
    if (!extras.length) return null;

    const wrap = element('div', null, 'feed-links');
    for (const item of extras) {
      const a = element('a', (item.label || item.url) + ' ↗', 'feed-ext-link');
      a.href = item.url;
      a.target = '_blank';
      a.rel = 'noreferrer';
      wrap.append(a);
    }
    return wrap;
  }

  function storyCard(story) {
    const card = element('article', null, 'feed-card');
    const bodyText = typeof story.text === 'string' ? story.text.trim() : '';
    const media = Array.isArray(story.media) ? story.media : [];
    const links = Array.isArray(story.links) ? story.links : [];

    if (!bodyText && !media.length && !links.length) throw Error('Empty story');

    if (bodyText) card.append(buildText(bodyText, links));
    const gallery = buildMediaGallery(media);
    if (gallery) card.append(gallery);
    const extLinks = buildLinks(links, bodyText);
    if (extLinks) card.append(extLinks);

    const published = new Date(story.published);
    if (!Number.isFinite(published.getTime())) throw Error('Invalid date');
    const footer = element('footer', null, 'feed-meta');
    const stamp = element('time', published.toLocaleString(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short'
    }));
    stamp.dateTime = published.toISOString();
    footer.append(stamp);
    card.append(footer);

    return card;
  }

  async function load() {
    try {
      const response = await fetch('news.json', { cache: 'no-cache' });
      if (!response.ok) throw Error();
      const { stories } = await response.json();
      const cards = Array.isArray(stories) ? stories.map(storyCard) : [];
      feed.replaceChildren(...(cards.length ? cards : [element('p', 'No posts yet. Check back later.', 'feed-state')]));
    } catch {
      feed.replaceChildren(element('p', 'The feed is unavailable. Try refreshing the page.', 'feed-state'));
    }
    if (animate && feed.children.length) {
      gsap.from(feed.children, {
        opacity: 0,
        y: 20,
        duration: .6,
        stagger: .05,
        ease: 'power3.out',
        clearProps: 'transform,opacity'
      });
    }
  }

  load();
})();
