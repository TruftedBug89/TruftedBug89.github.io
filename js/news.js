(() => {
  const feed = document.querySelector('section');
  const animate = window.gsap && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (animate) gsap.from('header', {y: 18, opacity: 0, duration: .7, ease: 'power3.out'});

  function element(tag, text) {
    const node = document.createElement(tag);
    node.textContent = text;
    return node;
  }

  function storyLink(story) {
    const link = document.createElement('a');
    if (!/^https:\/\/x\.com\/\w+\/status\/\d+$/.test(story.url)) throw Error();
    link.href = story.url;
    link.rel = 'noreferrer';
    if (story.avatar?.startsWith('https://pbs.twimg.com/profile_images/')) {
      const photo = document.createElement('img');
      photo.src = story.avatar;
      photo.loading = 'lazy';
      photo.alt = '';
      link.append(photo);
    }
    const published = new Date(story.published);
    const stamp = element('time', published.toLocaleString(undefined, {
      dateStyle: 'medium', timeStyle: 'short'
    }) + ' · View on 𝕏 ↗');
    stamp.dateTime = published.toISOString();
    link.append(element('strong', story.author), element('small', '@' + story.handle),
      element('p', story.text), stamp);
    return link;
  }

  async function load() {
    try {
      const response = await fetch('news.json', {cache: 'no-cache'});
      if (!response.ok) throw Error();
      const { stories } = await response.json();
      const cards = stories.map(storyLink);
      feed.replaceChildren(...(cards.length ? cards : [element('p', 'No posts yet. Check back later.')]));
    } catch {
      feed.replaceChildren(element('p', 'The feed is unavailable. Try refreshing the page.'));
    }
    if (animate) gsap.from(feed.children, {
      opacity: 0, y: 22, duration: .65, stagger: .045, ease: 'power3.out'
    });
  }
  load();
})();
