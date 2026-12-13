(() => {
  if (!window.gsap) return;
  const cards = gsap.utils.toArray('.home nav a');
  const media = gsap.matchMedia();
  media.add('(prefers-reduced-motion: no-preference)', () => {
    const entrance = gsap.timeline({defaults: {ease: 'power3.out'}});
    entrance.from('header', {y: -14, opacity: 0, duration: .65})
      .from(cards, {y: 36, opacity: 0, rotationX: -6, duration: .86, stagger: .085}, .06)
      .from('nav i', {scale: 1.21, duration: 1.32, stagger: .085, ease: 'power4.out'}, .06)
      .from('nav span', {opacity: 0, y: 18, duration: .6, stagger: .085}, .27);
    const events = new AbortController();
    const options = {signal: events.signal};
    cards.forEach(card => {
      const image = card.querySelector('i');
      const label = card.querySelector('span');
      const tiltX = gsap.quickTo(card, 'rotationX', {duration: .55});
      const tiltY = gsap.quickTo(card, 'rotationY', {duration: .55});
      const panX = gsap.quickTo(image, 'xPercent', {duration: .7});
      const panY = gsap.quickTo(image, 'yPercent', {duration: .7});
      function highlight(active) {
        gsap.to(image, {scale: active ? 1.095 : 1.012, duration: .75, ease: 'power3.out', overwrite: 'auto'});
        gsap.to(label, {y: active ? -4 : 0, duration: .4, overwrite: 'auto'});
        if (!active) {
          tiltX(0);
          tiltY(0);
          panX(0);
          panY(0);
        }
      }
      card.addEventListener('pointerenter', e => {
        if (e.pointerType === 'mouse') highlight(true);
      }, options);
      card.addEventListener('pointermove', e => {
        if (e.pointerType !== 'mouse') return;
        const bounds = card.getBoundingClientRect();
        const x = (e.clientX - bounds.left) / bounds.width - .5;
        const y = (e.clientY - bounds.top) / bounds.height - .5;
        tiltX(-6 * y);
        tiltY(6 * x);
        panX(-4 * x);
        panY(-4 * y);
      }, options);
      card.addEventListener('pointerleave', () => highlight(false), options);
      card.addEventListener('focus', () => highlight(true), options);
      card.addEventListener('blur', () => highlight(false), options);
      card.addEventListener('pointerdown', () => {
        gsap.fromTo(card, {scale: .975}, {scale: 1, duration: .45, ease: 'back.out(2)'});
      }, options);
    });
    return () => {
      events.abort();
      gsap.killTweensOf([...cards, ...document.querySelectorAll('nav i, nav span')]);
      gsap.set('nav a, nav i, nav span', {clearProps: 'transform,opacity'});
    };
  });
})();
