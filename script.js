/* WashU Olin: Specialized Business Master's landing page
   Plain JS, no dependencies. Every effect respects prefers-reduced-motion. */
(() => {
  const root = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  /* ---------- Hero entrance (waits for brand fonts, max 700ms) ---------- */
  const loaded = () => requestAnimationFrame(() => root.classList.add('is-loaded'));
  Promise.race([document.fonts ? document.fonts.ready : Promise.resolve(), new Promise(r => setTimeout(r, 700))]).then(loaded);

  /* ---------- Header + mobile menu ---------- */
  const header = $('[data-header]');
  const hero = $('.hero');
  const toggle = $('.menu-toggle');
  const setMenu = open => {
    root.classList.toggle('menu-open', open);
    toggle.setAttribute('aria-expanded', String(open));
  };
  toggle.addEventListener('click', () => setMenu(!root.classList.contains('menu-open')));
  $$('#site-nav a').forEach(a => a.addEventListener('click', () => setMenu(false)));
  addEventListener('keydown', e => { if (e.key === 'Escape') setMenu(false); });
  addEventListener('resize', () => { if (innerWidth > 860) setMenu(false); });

  let lastY = scrollY;
  function updateHeader(y) {
    if (root.classList.contains('menu-open')) return;
    if (y > lastY + 4 && y > 400) header.classList.add('is-hidden');
    else if (y < lastY - 4) header.classList.remove('is-hidden');
  }

  /* ---------- Floating apply button: after the hero, hidden over the apply section and footer ---------- */
  const floatBtn = $('[data-float]');
  const endZones = new Set();
  new IntersectionObserver(entries => {
    entries.forEach(e => (e.isIntersecting ? endZones.add(e.target) : endZones.delete(e.target)));
    updateFloat(scrollY);
  }).observe($('#apply'));
  function updateFloat(y) {
    const pastHero = y > hero.offsetTop + hero.offsetHeight * 0.6;
    floatBtn.classList.toggle('is-shown', pastHero && endZones.size === 0);
  }
  new IntersectionObserver(([e]) => { e.isIntersecting ? endZones.add(e.target) : endZones.delete(e.target); updateFloat(scrollY); })
    .observe($('.footer'));

  /* ---------- Odometer digits (rankings) ---------- */
  $$('.odometer').forEach(el => {
    const value = el.dataset.value;
    el.textContent = '';
    el.setAttribute('aria-hidden', 'true');
    el.insertAdjacentHTML('beforebegin', `<span class="sr-only">${value}</span>`);
    [...value].forEach((d, i) => {
      const strip = Array.from({ length: 20 }, (_, n) => `<span>${n % 10}</span>`).join('');
      el.insertAdjacentHTML('beforeend', `<span class="odo-digit"><span class="odo-strip" data-d="${d}" style="transition-delay:${i * 140}ms">${strip}</span></span>`);
    });
  });
  // each column holds 0-9 twice, so it is as wide as the widest digit; shrink it to the final digit
  const textWidth = el => { const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect().width; };
  const roll = scope => $$('.odo-strip', scope).forEach(s => {
    s.parentElement.style.width = `calc(${textWidth(s.children[10 + +s.dataset.d])}px + .03em)`;
    s.style.transform = `translateY(-${((10 + +s.dataset.d) / 20) * 100}%)`;
  });

  /* ---------- Reveal on scroll ---------- */
  const revealables = $$('[data-reveal]');
  if (reduced || !('IntersectionObserver' in window)) {
    revealables.forEach(el => el.classList.add('is-in'));
    roll(document);
  } else {
    const reveal = (opts) => {
      const io = new IntersectionObserver(entries => {
        let i = 0;
        entries.filter(e => e.isIntersecting).forEach(({ target }) => {
          target.style.setProperty('--i', i++);
          target.classList.add('is-in');
          roll(target);
          io.unobserve(target);
        });
      }, opts);
      return io;
    };
    // text waits until it is well in view; photos start just before they enter, so they never lag
    const textIO = reveal({ threshold: 0.15, rootMargin: '0px 0px -6% 0px' });
    const imgIO = reveal({ threshold: 0, rootMargin: '0px 0px 12% 0px' });
    revealables.forEach(el => (el.dataset.reveal === 'img' ? imgIO : textIO).observe(el));
  }

  /* ---------- Employer ticker: duplicate the list once for a seamless loop ---------- */
  const track = $('.ticker__track');
  if (track && !reduced) {
    $$('li', track).forEach(li => {
      const c = li.cloneNode(true);
      c.setAttribute('aria-hidden', 'true');
      track.appendChild(c);
    });
  }

  /* ---------- Deadline timeline: mark passed / next round from today's date ---------- */
  const timeline = $('[data-timeline]');
  if (timeline) {
    const rounds = $$('.timeline__round', timeline);
    const now = new Date();
    const due = rounds.map(r => (r.dataset.due ? new Date(r.dataset.due + 'T23:59:59') : null));
    let next = due.findIndex(d => d && d >= now);
    if (next === -1) next = rounds.length - 1;           // only rolling admissions left
    rounds.forEach((r, i) => {
      const status = $('.timeline__status', r);
      if (i < next) { r.classList.add('is-past'); status.textContent = 'Closed'; }
      if (i === next) { r.classList.add('is-next'); status.textContent = i === rounds.length - 1 ? 'Open' : 'Next deadline'; }
    });
    let frac = 0;
    if (next > 0 && due[next] && due[next - 1]) frac = clamp((now - due[next - 1]) / (due[next] - due[next - 1]));
    timeline.style.setProperty('--progress', (next === 0 ? 0 : ((next - 1 + frac) / rounds.length) * 100) + '%');
    if (reduced) timeline.classList.add('is-drawn');
    else new IntersectionObserver(([e], o) => {
      if (e.isIntersecting) { timeline.classList.add('is-drawn'); o.disconnect(); }
    }, { threshold: 0.4 }).observe(timeline);
  }

  /* ---------- Quote: words light up as it scrolls through ---------- */
  const quote = $('[data-words]');
  let words = [];
  if (quote && !reduced) {
    quote.innerHTML = quote.textContent.trim().split(/\s+/).map(w => `<span class="w">${w}</span>`).join(' ');
    words = $$('.w', quote);
  }
  function updateQuote(vh) {
    if (!words.length) return;
    const r = quote.getBoundingClientRect();
    if (r.bottom < 0 || r.top > vh) return;
    const p = clamp((vh * 0.88 - r.top) / (r.height + vh * 0.38));
    const n = words.length;
    words.forEach((w, i) => w.style.setProperty('--o', (0.16 + 0.84 * clamp(p * (n + 2) - i)).toFixed(3)));
  }

  /* ---------- Parallax: hero photo, campus band drift, apply background ---------- */
  const heroImg = $('.hero__media img');
  const drift = $('[data-drift]');
  const applyBg = $('.apply__bg');
  const progressOf = (el, vh) => {
    const r = el.getBoundingClientRect();
    return { r, p: clamp((vh - r.top) / (vh + r.height)), on: r.bottom > 0 && r.top < vh };
  };
  function updateParallax(vh) {
    if (reduced) return;
    const h = progressOf(heroImg.parentElement, vh);
    if (h.on) heroImg.style.setProperty('--par', (-h.p * 90).toFixed(1) + 'px');
    if (drift && innerWidth > 720) {
      const d = progressOf(drift.parentElement, vh);
      if (d.on) drift.style.setProperty('--drift', (-d.p * Math.max(0, drift.scrollWidth - innerWidth)).toFixed(1) + 'px');
    }
    const a = progressOf(applyBg.parentElement, vh);
    if (a.on) applyBg.style.setProperty('--par', ((a.p - 0.5) * -90).toFixed(1) + 'px');
  }

  /* ---------- One rAF-throttled scroll loop ---------- */
  let ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      const y = scrollY, vh = innerHeight;
      updateHeader(y);
      updateFloat(y);
      updateQuote(vh);
      updateParallax(vh);
      lastY = y;
      ticking = false;
    });
  }
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);
  onScroll();
})();
