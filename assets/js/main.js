/* ==========================================================================
   RONIN — interactions & motion (GSAP + ScrollTrigger + Lenis)
   ========================================================================== */
(function () {
  'use strict';
  const root = document.documentElement;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const desktopMQ = window.matchMedia('(min-width: 1200px)');
  const hasGSAP = typeof window.gsap !== 'undefined';

  /* ---------- viewport unit (excludes scrollbar) ---------- */
  function setVW() { root.style.setProperty('--vw', root.clientWidth + 'px'); }
  setVW();

  /* ---------- Druk Wide detection: if not installed, use tuned fallback tracking ---------- */
  function detectDruk() {
    const c = document.createElement('canvas').getContext('2d');
    const txt = 'RONIN STUDIO 48+';
    c.font = '900 40px "Zalando Sans Expanded"';
    const z = c.measureText(txt).width;
    c.font = '900 40px "Druk Wide Bold", "Druk Wide", "DrukWide-Bold", "Zalando Sans Expanded"';
    const d = c.measureText(txt).width;
    root.classList.toggle('no-druk', Math.abs(z - d) < 0.5);
  }

  /* ---------- fit the big RONIN wordmarks to their design width ---------- */
  function fitWordmarks() {
    $$('.js-fit').forEach((el) => {
      const span = el.firstElementChild;
      el.style.fontSize = '';
      const target = el.clientWidth || el.parentElement.clientWidth;
      const w = span.getBoundingClientRect().width;
      if (!w || !target) return;
      const fs = parseFloat(getComputedStyle(el).fontSize);
      el.style.fontSize = (fs * target / w) + 'px';
    });
  }

  /* ---------- film grain texture ---------- */
  (function grain() {
    const c = document.createElement('canvas'); c.width = c.height = 180;
    const x = c.getContext('2d'); const id = x.createImageData(180, 180);
    for (let i = 0; i < id.data.length; i += 4) { const v = Math.random() * 255; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255; }
    x.putImageData(id, 0, 0);
    root.style.setProperty('--grain', `url(${c.toDataURL('image/png')})`);
  })();

  /* ---------- marquee tracks: clone until wide enough ---------- */
  $$('.marquee__row').forEach((row) => {
    const track = $('.marquee__track', row);
    const html = track.innerHTML;
    track.innerHTML = html.repeat(4);
    const clone = track.cloneNode(true); clone.setAttribute('aria-hidden', 'true');
    row.appendChild(clone);
  });

  /* ---------- mobile menu ---------- */
  const burger = $('.header__burger');
  function closeMenu() { document.body.classList.remove('menu-open'); burger.setAttribute('aria-expanded', 'false'); $('.menu').setAttribute('aria-hidden', 'true'); lenis && lenis.start(); }
  burger.addEventListener('click', () => {
    const open = !document.body.classList.contains('menu-open');
    document.body.classList.toggle('menu-open', open);
    burger.setAttribute('aria-expanded', String(open));
    $('.menu').setAttribute('aria-hidden', String(!open));
    if (lenis) open ? lenis.stop() : lenis.start();
  });
  $$('.menu a').forEach(a => a.addEventListener('click', closeMenu));

  /* ---------- services hover (works without GSAP too) ---------- */
  const preview = $('.services__preview');
  const pImg = preview && $('.polaroid__img img', preview);
  const pCap = preview && $('.polaroid__cap', preview);
  $$('.srv').forEach((row, i) => {
    const activate = () => {
      $$('.srv').forEach(r => r.classList.toggle('is-active', r === row));
      if (!preview) return;
      if (pImg.getAttribute('src') !== row.dataset.img) {
        pImg.src = row.dataset.img;
        pImg.classList.toggle('is-cover', !row.dataset.img.includes('geisha-preview'));
        pCap.textContent = row.dataset.cap;
      }
      if (hasGSAP && desktopMQ.matches) {
        gsap.to(preview, { y: (i - 0) * row.offsetHeight, rotate: (i % 2 ? 1 : -1) * 2, duration: .8, ease: 'expo.out' });
        gsap.fromTo(pImg, { scale: 1.25, filter: 'brightness(2)' }, { scale: 1, filter: 'brightness(1)', duration: .9, ease: 'expo.out' });
      }
    };
    row.addEventListener('mouseenter', activate);
    row.addEventListener('click', activate);
  });

  let lenis = null;
  let marqueeBoost = 0;

  /* ======================================================================
     Without GSAP (or reduced motion) — show everything, done.
     ====================================================================== */
  function staticBoot() {
    root.classList.add('is-loaded');
    document.fonts && document.fonts.ready.then(() => { detectDruk(); fitWordmarks(); });
    window.addEventListener('resize', () => { setVW(); fitWordmarks(); });
  }
  if (!hasGSAP || reduce) {
    staticBoot();
    if (hasGSAP && reduce) { /* keep layout static */ }
    // initial services preview position
    return;
  }

  gsap.registerPlugin(ScrollTrigger);
  gsap.config({ nullTargetWarn: false });

  /* ---------- Lenis smooth scroll ---------- */
  if (typeof window.Lenis !== 'undefined') {
    lenis = new Lenis({ lerp: 0.085, smoothWheel: true, wheelMultiplier: 1 });
    lenis.on('scroll', (e) => {
      ScrollTrigger.update();
      window.RONIN_PETALS && window.RONIN_PETALS.scroll(e.velocity);
      marqueeBoost = Math.min(Math.abs(e.velocity) * 0.12, 6) * Math.sign(e.velocity || 1);
    });
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    lenis.stop();
  }

  /* ---------- anchors ---------- */
  $$('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
    const id = a.getAttribute('href');
    const t = id === '#top' ? 0 : $(id);
    if (t === null) return;
    e.preventDefault();
    const off = desktopMQ.matches ? -root.clientWidth / 192 * 10 : -70;
    lenis ? lenis.scrollTo(t, { offset: t === 0 ? 0 : off, duration: 1.6 }) : window.scrollTo({ top: t ? t.offsetTop : 0, behavior: 'smooth' });
  }));

  /* ---------- header behaviour ---------- */
  const header = $('.header');
  // header: hide on scroll down, show on scroll up — with hysteresis so it never flickers
  let lastY = 0, anchorY = 0, hidden = false;
  ScrollTrigger.create({
    start: 0, end: 'max',
    onUpdate: (self) => {
      const y = self.scroll();
      header.classList.toggle('is-scrolled', y > 40);
      const dir = y > lastY ? 1 : -1;
      if ((dir === 1 && hidden) || (dir === -1 && !hidden)) anchorY = y; // still moving the same way
      if (!hidden && dir === 1 && y > 400 && y - anchorY > 60) { hidden = true; anchorY = y; }
      if (hidden && dir === -1 && anchorY - y > 40) { hidden = false; anchorY = y; }
      if (y < 400 || document.body.classList.contains('menu-open')) hidden = false;
      header.classList.toggle('is-hidden', hidden);
      lastY = y;
    }
  });
  $$('.header__nav a').forEach((a) => {
    const sec = $(a.getAttribute('href'));
    if (!sec) return;
    ScrollTrigger.create({ trigger: sec, start: 'top 50%', end: 'bottom 50%', onToggle: (s) => a.classList.toggle('is-current', s.isActive) });
  });

  /* ---------- marquee loop ---------- */
  const rows = $$('.marquee__row').map((row) => ({ row, tracks: $$('.marquee__track', row), x: 0, dir: +row.dataset.dir || 1 }));
  gsap.ticker.add(() => {
    marqueeBoost *= 0.92;
    rows.forEach((r) => {
      const w = r.tracks[0].offsetWidth; if (!w) return;
      r.x += (0.6 + Math.abs(marqueeBoost)) * r.dir * (desktopMQ.matches ? root.clientWidth / 1920 : 0.6);
      if (r.x <= -w) r.x += w; if (r.x > 0) r.x -= w;
      r.tracks.forEach((t) => { t.style.transform = `translate3d(${r.x}px,0,0)`; });
    });
  });

  /* ---------- custom cursor ---------- */
  if (fine) {
    const cur = $('.cursor'), dot = $('.cursor__dot'), ring = $('.cursor__ring');
    const qx = gsap.quickTo(dot, 'x', { duration: .12, ease: 'power3' }), qy = gsap.quickTo(dot, 'y', { duration: .12, ease: 'power3' });
    const rx = gsap.quickTo(ring, 'x', { duration: .5, ease: 'power3' }), ry = gsap.quickTo(ring, 'y', { duration: .5, ease: 'power3' });
    window.addEventListener('pointermove', (e) => { qx(e.clientX); qy(e.clientY); rx(e.clientX); ry(e.clientY); }, { passive: true });
    document.addEventListener('pointerover', (e) => {
      const view = e.target.closest('[data-cursor="view"]');
      const link = e.target.closest('a, button, .srv, input');
      cur.classList.toggle('is-view', !!view);
      cur.classList.toggle('is-link', !view && !!link);
    });
    /* magnetic buttons */
    $$('.magnetic').forEach((el) => {
      const mx = gsap.quickTo(el, 'x', { duration: .6, ease: 'elastic.out(1, .4)' });
      const my = gsap.quickTo(el, 'y', { duration: .6, ease: 'elastic.out(1, .4)' });
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        mx((e.clientX - r.left - r.width / 2) * 0.25); my((e.clientY - r.top - r.height / 2) * 0.35);
      });
      el.addEventListener('pointerleave', () => { mx(0); my(0); });
    });
  }

  /* ======================================================================
     Scroll animations
     ====================================================================== */
  function setupScroll() {
    // pinned gallery first, so every trigger below accounts for its scroll length
    const mmPin = gsap.matchMedia();
    mmPin.add('(min-width: 1200px)', () => {
      const pin = $('.work__pin'), track = $('.work__track'), bar = $('.work__bar i'), num = $('.js-work-n');
      const cards = $$('.card', track);
      const dist = () => Math.max(0, track.scrollWidth - pin.clientWidth);
      const skew = gsap.quickTo(cards, 'skewX', { duration: .5, ease: 'power3' });
      const tween = gsap.to(track, {
        x: () => -dist(), ease: 'none',
        scrollTrigger: {
          trigger: pin, pin: true, refreshPriority: 10, start: 'top top', end: () => '+=' + dist(), scrub: 1, invalidateOnRefresh: true, anticipatePin: 1,
          onUpdate: (st) => {
            bar.style.transform = `scaleX(${st.progress})`;
            num.textContent = String(Math.min(cards.length, 1 + Math.floor(st.progress * cards.length * .999))).padStart(2, '0');
            skew(gsap.utils.clamp(-6, 6, st.getVelocity() / -400));
          }
        }
      });
      cards.forEach((card, i) => {
        const media = $('.card__media', card), img = $('img', media);
        gsap.set(img, { scale: 1.16 });
        gsap.fromTo(img, { xPercent: -5 }, { xPercent: 5, ease: 'none', scrollTrigger: { trigger: card, containerAnimation: tween, start: 'left right', end: 'right left', scrub: true } });
        gsap.from(card, { y: i % 2 ? 140 : -60, rotation: i % 2 ? 4 : -3, autoAlpha: 0, duration: 1.2, ease: 'expo.out',
          scrollTrigger: { trigger: card, containerAnimation: tween, start: 'left 92%' } });
        // 3D tilt toward the cursor
        const rx = gsap.quickTo(media, 'rotationX', { duration: .6, ease: 'power3' });
        const ry = gsap.quickTo(media, 'rotationY', { duration: .6, ease: 'power3' });
        media.addEventListener('pointermove', (e) => {
          const r = media.getBoundingClientRect();
          ry(((e.clientX - r.left) / r.width - .5) * 10); rx(-((e.clientY - r.top) / r.height - .5) * 8);
        });
        media.addEventListener('pointerleave', () => { rx(0); ry(0); });
      });
      return () => { cards.forEach(c => gsap.set(c, { clearProps: 'all' })); };
    });
    // headings — line mask reveal
    $$('[data-lines]').forEach((el) => {
      if (el.closest('.hero')) return; // hero handled by intro
      gsap.from($$('.line > span', el), {
        yPercent: 115, rotate: 3, duration: 1.2, ease: 'expo.out', stagger: .09,
        scrollTrigger: { trigger: el, start: 'top 88%' },
        onComplete: () => el.classList.add('lines-done')
      });
    });
    // fades
    $$('[data-fade]').forEach((el) => {
      if (el.closest('.hero')) return;
      gsap.from(el, { y: 40, autoAlpha: 0, duration: 1.1, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 92%' } });
    });
    // image clip reveals
    $$('[data-reveal="clip"]').forEach((el) => {
      if (el.closest('.hero')) return;
      const img = $('img', el);
      gsap.timeline({ scrollTrigger: { trigger: el, start: 'top 85%' }, onComplete: () => gsap.set(el, { clearProps: 'clipPath' }) })
        .from(el, { clipPath: 'inset(100% 0% 0% 0%)', duration: 1.4, ease: 'expo.inOut' })
        .from(img, { scale: 1.2, duration: 1.4, ease: 'expo.out' }, '<.2');
    });
    // red sakura band: earlier, smooth wipe
    const wall = $('.manifesto__wall');
    if (wall) gsap.from(wall, { clipPath: 'inset(0% 100% 0% 0%)', duration: 1.5, ease: 'power3.out', scrollTrigger: { trigger: wall, start: 'top bottom' } });
    $$('[data-reveal="wipe"]').forEach((el) => {
      gsap.timeline({ scrollTrigger: { trigger: el, start: 'top 78%' } })
        .from(el, { clipPath: 'inset(0% 100% 0% 0%)', duration: 1.8, ease: 'expo.inOut' })
        .from(el.querySelector('img'), { scaleX: 1.25, xPercent: -6, duration: 2, ease: 'expo.out' }, '<');
    });
    // brush kanji ink-in
    $$('[data-ink]').forEach((el) => {
      gsap.from(el.children.length ? el.children : el, {
        clipPath: 'inset(0% 0% 100% 0%)', filter: 'blur(10px)', y: -20, duration: 1.4, ease: 'expo.out', stagger: .15,
        scrollTrigger: { trigger: el, start: 'top 85%' }
      });
    });
    // parallax helpers
    $$('[data-parallax]').forEach((el) => {
      const k = parseFloat(el.dataset.parallax);
      gsap.to(el, { yPercent: k * 100, ease: 'none', scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: true } });
    });
    // sakura branches breathe in the wind
    $$('.flip-x').forEach((el) => gsap.set(el, { scaleX: -1, scaleY: 1, rotation: 0 }));
    $$('[data-sway]').forEach((el, i) => {
      const amp = 9 + (i % 3) * 3;
      gsap.fromTo(el, { yPercent: amp }, { yPercent: -amp, ease: 'none', scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: 1.2 } });
    });
    $$('[data-float]').forEach((el) => {
      gsap.to(el, { y: -16, rotation: -2, duration: 2.8, ease: 'sine.inOut', yoyo: true, repeat: -1 });
    });

    const mm = gsap.matchMedia();

    // hero — scroll-out parallax
    gsap.fromTo('.hero__visual-img', { yPercent: 0 }, { yPercent: 7, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
    gsap.to('.hero__wordmark', { yPercent: 18, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });

    // manifesto — wall band slides, geisha rises
    gsap.from('.manifesto__text img', { rotate: -25, scale: .4, autoAlpha: 0, duration: 1.2, ease: 'back.out(2)', scrollTrigger: { trigger: '.manifesto__text', start: 'top 85%' } });

    // studio — branch image counter-parallax, oni stamp
    gsap.fromTo('.studio__bg', { yPercent: 5 }, { yPercent: -5, ease: 'none', scrollTrigger: { trigger: '.studio', start: 'top bottom', end: 'bottom top', scrub: 1.2 } });
    gsap.from('.studio__oni', { scale: 1.8, rotate: -20, autoAlpha: 0, duration: .9, ease: 'expo.out', scrollTrigger: { trigger: '.studio__title', start: 'top 70%' } });
    gsap.from('.studio__cta', { y: 40, autoAlpha: 0, duration: 1, ease: 'expo.out', scrollTrigger: { trigger: '.studio__cta', start: 'top 95%' } });

    // services — rows cut in, petals drift
    gsap.from('.srv', { y: 60, autoAlpha: 0, duration: 1, ease: 'expo.out', stagger: .1, scrollTrigger: { trigger: '.services__list', start: 'top 85%' } });
    gsap.from('.services__preview .polaroid', { rotate: 30, scale: .5, autoAlpha: 0, duration: 1.2, ease: 'back.out(1.6)', scrollTrigger: { trigger: '.services__list', start: 'top 70%' } });
    gsap.to('.services__petal--a > div', { yPercent: 10, ease: 'none', scrollTrigger: { trigger: '.services', start: 'top bottom', end: 'bottom top', scrub: true } });
    gsap.to('.services__petal--b > div', { yPercent: -12, ease: 'none', scrollTrigger: { trigger: '.services', start: 'top bottom', end: 'bottom top', scrub: true } });

    // work cards — mobile/tablet: vertical reveals; desktop: pinned horizontal gallery
    mm.add('(max-width: 1199px)', () => {
      $$('.card').forEach((card) => {
        const media = $('.card__media', card), img = $('img', media);
        gsap.timeline({ scrollTrigger: { trigger: card, start: 'top 85%' } })
          .from(media, { clipPath: 'polygon(0 0, 0 0, 0 100%, 0 100%)', duration: 1.4, ease: 'expo.inOut' })
          .from(img, { scale: 1.3, duration: 1.8, ease: 'expo.out' }, '<.3')
          .from($$('.chip, .card__arrow', media), { scale: 0, duration: .6, ease: 'back.out(2)', stagger: .1 }, '<.5');
      });
    });
    gsap.from('.work__kanji', { rotate: -12, scale: .6, autoAlpha: 0, duration: 1.2, ease: 'expo.out', scrollTrigger: { trigger: '.work', start: 'top 80%' } });

    // the code — torii zoom, rule draw, cards rise
    gsap.fromTo('.code__torii img', { scale: 1.12, yPercent: 6 }, { scale: 1, yPercent: 0, ease: 'none', scrollTrigger: { trigger: '.code__torii', start: 'top bottom', end: 'bottom 60%', scrub: true } });
    gsap.from('.code__rule', { scaleX: 0, duration: 1.6, ease: 'expo.inOut', scrollTrigger: { trigger: '.code', start: 'top 90%' } });
    gsap.from('.value', { y: 120, autoAlpha: 0, duration: 1.2, ease: 'expo.out', stagger: .14, clearProps: 'transform', scrollTrigger: { trigger: '.code__values', start: 'top 90%' } });
    gsap.from('.value__kanji', { clipPath: 'inset(0 0 100% 0)', y: -30, duration: 1.3, ease: 'expo.out', stagger: .14, delay: .3, clearProps: 'transform,clipPath', scrollTrigger: { trigger: '.code__values', start: 'top 85%' } });

    // process — timeline draws, dots ignite, cards stagger
    const steps = $$('.step');
    const ptl = gsap.timeline({ scrollTrigger: { trigger: '.process', start: 'top 70%' } });
    ptl.from('.process__line', { scaleX: 0, duration: 1.8, ease: 'expo.inOut' })
      .from($$('.step__dot'), { scale: 0, duration: .6, ease: 'back.out(3)', stagger: .2 }, '<.3')
      .from($$('.step__card'), { y: 80, autoAlpha: 0, duration: 1.1, ease: 'expo.out', stagger: .12 }, '<.1');
    steps.forEach((s) => {
      s.addEventListener('mouseenter', () => {
        steps.forEach((o) => { o.classList.toggle('is-active', o === s); const d = $('.step__dot', o); d.src = o === s ? 'assets/img/dot-active.svg' : 'assets/img/dot.svg'; });
      });
    });

    // numbers — count up + band wipe
    gsap.from('.numbers__band, .numbers', { clipPath: 'inset(0 0 100% 0)', duration: 1.2, ease: 'expo.inOut', scrollTrigger: { trigger: '.numbers', start: 'top 85%' } });
    $$('[data-count]').forEach((el) => {
      const end = +el.dataset.count, pad = +el.dataset.pad || 0, o = { v: 0 };
      gsap.to(o, { v: end, duration: 2, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 90%' },
        onUpdate: () => { el.textContent = String(Math.round(o.v)).padStart(pad, '0'); } });
    });
    gsap.from('.num__ghost', { yPercent: 40, autoAlpha: 0, duration: 1.4, ease: 'expo.out', stagger: .1, scrollTrigger: { trigger: '.numbers', start: 'top 75%' } });

    // founder — katana slash-in, geisha drift
    gsap.from('.founder__katana', { xPercent: 60, yPercent: -40, rotate: 60, autoAlpha: 0, duration: 1.6, ease: 'expo.out', scrollTrigger: { trigger: '.founder__art', start: 'top 70%' } });
    gsap.fromTo('.founder__geisha', { yPercent: 5 }, { yPercent: -5, ease: 'none', scrollTrigger: { trigger: '.founder', start: 'top bottom', end: 'bottom top', scrub: 1.2 } });
    gsap.from('.awards li', { x: 60, autoAlpha: 0, duration: 1, ease: 'expo.out', stagger: .08, scrollTrigger: { trigger: '.awards', start: 'top 90%' } });

    // contact — red slab rises, oni slides
    gsap.from('.contact__rule', { scaleX: 0, duration: 1.5, ease: 'expo.inOut', scrollTrigger: { trigger: '.contact', start: 'top 70%' } });
    gsap.fromTo('.contact__oni img', { xPercent: -6 }, { xPercent: 0, ease: 'none', scrollTrigger: { trigger: '.contact', start: 'top bottom', end: 'center center', scrub: true } });
    gsap.from('.contact__mail', { clipPath: 'inset(0 100% 0 0)', duration: 1.4, ease: 'expo.inOut', scrollTrigger: { trigger: '.contact__mail', start: 'top 90%' } });
    gsap.from('.contact__btns > a', { autoAlpha: 0, duration: 1, ease: 'power2.out', stagger: .12, scrollTrigger: { trigger: '.contact__btns', start: 'top 95%' } });

    // footer — wordmark rises out of the floor
    gsap.from('.footer__wordmark span', { yPercent: 60, clipPath: 'inset(0 0 100% 0)', duration: 1.6, ease: 'expo.out', scrollTrigger: { trigger: '.footer__wordmark', start: 'top 95%' } });
    gsap.from('.footer__col', { y: 30, autoAlpha: 0, duration: 1, ease: 'expo.out', stagger: .08, scrollTrigger: { trigger: '.footer', start: 'top 85%' } });
  }

  /* ---------- hero: soft mouse parallax on the eye and the wordmark ---------- */
  if (fine) {
    const eye = $('.hero__visual-img'), word = $('.hero__wordmark');
    const ex = gsap.quickTo(eye, 'x', { duration: 1.4, ease: 'power3' }), ey = gsap.quickTo(eye, 'y', { duration: 1.4, ease: 'power3' });
    const wx = gsap.quickTo(word, 'x', { duration: 1.8, ease: 'power3' }), wy = gsap.quickTo(word, 'y', { duration: 1.8, ease: 'power3' });
    window.addEventListener('pointermove', (e) => {
      if (window.scrollY > window.innerHeight * 1.5) return;
      const nx = e.clientX / window.innerWidth - .5, ny = e.clientY / window.innerHeight - .5;
      ex(-nx * 24); ey(-ny * 20); wx(nx * 22); wy(ny * 12);
    }, { passive: true });
  }

  /* ======================================================================
     Preloader → hero intro
     ====================================================================== */
  function heroIntro() {
    const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
    tl.from('.hero__visual', { clipPath: 'inset(0% 0% 0% 100%)', duration: 1.6, ease: 'expo.inOut' })
      .fromTo('.hero__visual-img', { scale: 1.4 }, { scale: 1.04, duration: 2.2 }, '<.2')
      .from('.hero__title .line > span', { yPercent: 115, rotate: 4, duration: 1.3, stagger: .08, onComplete: () => $$('.hero [data-lines]').forEach(e => e.classList.add('lines-done')) }, '<.1')
      .from('.hero__heading .eyebrow', { autoAlpha: 0, x: -20, duration: 1 }, '<')
      .from('.hero__wordmark span', { yPercent: 70, clipPath: 'inset(0 0 100% 0)', duration: 1.6 }, '<.15')
      .from('.hero__oni', { scale: 2.2, rotate: -25, autoAlpha: 0, duration: 1, ease: 'expo.out' }, '<.4')
      .from('.hero__sakura-t img', { xPercent: 30, yPercent: -30, rotate: 8, autoAlpha: 0, duration: 2 }, '<-.4')
      .from('.hero__sakura-r img', { xPercent: 30, yPercent: 20, rotate: -6, autoAlpha: 0, duration: 2 }, '<.1')
      .from('.hero__cta', { y: 40, autoAlpha: 0, duration: 1 }, '<.3')
      .from('.hero__tagline .role-line', { autoAlpha: 0, x: -30, duration: 1 }, '<.1')
      .from('.hero__tag-text .line > span', { yPercent: 110, duration: 1.1, stagger: .08 }, '<')
      .from('.hero__koi img', { x: 120, y: 40, rotate: 12, autoAlpha: 0, duration: 2 }, '<.1')
      .from('.header > *', { y: -30, autoAlpha: 0, duration: 1, stagger: .06 }, '<-1.2');
    return tl;
  }

  function preload() {
    const pre = $('.preloader');
    const count = $('.js-count');
    const bar = $('.preloader__bar i');
    const kanji = $$('.preloader__kanji span');
    const critical = ['assets/img/hero-visual.webp', 'assets/img/wordmark-fill.webp', 'assets/img/sakura-branch.webp', 'assets/img/sakura-top.webp', 'assets/img/oni-kanji.webp', 'assets/img/koi.webp'];
    let loaded = 0; const total = critical.length + 1;
    const prog = { v: 0 };
    const tick = () => { prog.target = loaded / total; };
    critical.forEach((src) => { const im = new Image(); im.onload = im.onerror = () => { loaded++; tick(); }; im.src = src; });
    (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => { loaded++; tick(); detectDruk(); fitWordmarks(); });
    prog.target = 0;

    gsap.set(kanji, { clipPath: 'inset(0% 0% 100% 0%)' });
    gsap.to(kanji, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.4, ease: 'power3.inOut', stagger: .35 });
    gsap.from('.preloader__top span, .preloader__word', { autoAlpha: 0, y: 10, duration: .8, stagger: .1 });

    const minTime = 1.8; const t0 = performance.now();
    return new Promise((resolve) => {
      const step = () => {
        const elapsed = (performance.now() - t0) / 1000;
        const capped = Math.min(prog.target, elapsed / minTime);
        prog.v += (capped - prog.v) * 0.12;
        if (prog.target >= 1 && elapsed >= minTime && prog.v > 0.995) prog.v = 1;
        count.textContent = String(Math.round(prog.v * 100)).padStart(3, '0');
        bar.style.transform = `scaleX(${prog.v})`;
        if (prog.v >= 1) { gsap.ticker.remove(step); resolve(); }
      };
      gsap.ticker.add(step);
      setTimeout(() => { prog.target = 1; }, 6000); // never block longer than this
    }).then(() => new Promise((resolve) => {
      const W = window.innerWidth, H = window.innerHeight;
      const ang = -Math.atan2(0.24 * H, W) * 180 / Math.PI;
      const nx = Math.sin(-ang * Math.PI / 180), ny = Math.cos(-ang * Math.PI / 180); // perpendicular push
      const tl = gsap.timeline({ onComplete: () => { root.classList.add('is-loaded'); pre.remove(); resolve(); } });
      tl.to('.preloader__inner', { autoAlpha: 0, duration: .5, ease: 'power2.in' })
        .set('.preloader__slash', { rotate: ang, autoAlpha: 1 })
        .to('.preloader__slash', { scaleX: 1, duration: .45, ease: 'expo.inOut' })
        .to('.preloader__slash', { autoAlpha: 0, duration: .3 }, '+=.05')
        .add(() => { heroIntro(); lenis && lenis.start(); }, '<')
        .to('.preloader__half--a', { x: -nx * 60 - 40, y: -ny * H * 0.7, duration: 1.3, ease: 'expo.inOut' }, '<')
        .to('.preloader__half--b', { x: nx * 60 + 40, y: ny * H * 0.7, duration: 1.3, ease: 'expo.inOut' }, '<');
    }));
  }

  /* ---------- boot ---------- */
  window.addEventListener('resize', () => { setVW(); fitWordmarks(); });
  let rT; window.addEventListener('resize', () => { clearTimeout(rT); rT = setTimeout(() => ScrollTrigger.refresh(), 200); });
  desktopMQ.addEventListener('change', () => { setVW(); fitWordmarks(); ScrollTrigger.refresh(); });
  window.scrollTo(0, 0);
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

  setupScroll();
  ScrollTrigger.sort();
  preload().then(() => { fitWordmarks(); ScrollTrigger.refresh(); });
})();
