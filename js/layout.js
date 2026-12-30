// =========================================================
// layout.js, renders the shared header, footer and floating buttons
// from js/site.js, so every page stays consistent from ONE place.
// =========================================================
import { site, serviceTimes, navLinks, moreLinks } from './site.js';

const link = (l, page) =>
  `<li><a href="${l.href}"${l.page === page ? ' aria-current="page"' : ''}>${l.label}</a></li>`;

const socials = [
  ['Facebook', site.facebook, 'fa-brands fa-facebook-f'],
  ['YouTube', site.youtube, 'fa-brands fa-youtube'],
  ['Instagram', site.instagram, 'fa-brands fa-instagram'],
  ['TikTok', site.tiktok, 'fa-brands fa-tiktok'],
];
const socialLinks = () =>
  socials
    .map(([name, href, icon]) => `<a href="${href}" target="_blank" rel="noopener noreferrer" aria-label="${name}"><i class="${icon}" aria-hidden="true"></i></a>`)
    .join('');

function headerHTML(page) {
  const inMore = moreLinks.some((l) => l.page === page);
  return `
<a class="skip-link" href="#main">Skip to main content</a>
<header class="site-header">
  <div class="container header-inner">
    <a class="brand" href="index.html" aria-label="${site.name}, home">
      <img src="${site.logo}" alt="" width="48" height="48">
      <span class="brand-text"><strong>${site.name}</strong><span>Kilifi · ${site.short}</span></span>
    </a>
    <nav class="main-nav" id="main-nav" aria-label="Primary">
      <ul class="nav-list">
        ${navLinks.map((l) => link(l, page)).join('')}
        <li class="has-dropdown">
          <button type="button" class="dropdown-toggle${inMore ? ' is-current' : ''}" aria-expanded="false" aria-haspopup="true">More <i class="fa-solid fa-chevron-down" aria-hidden="true"></i></button>
          <ul class="dropdown">${moreLinks.map((l) => link(l, page)).join('')}</ul>
        </li>
      </ul>
      <div class="nav-tools">
        <a href="members.html" class="icon-btn member-link" aria-label="Member sign in"${page === 'members' ? ' aria-current="page"' : ''}><i class="fa-solid fa-user" aria-hidden="true"></i></a>
        <button type="button" class="icon-btn search-toggle" aria-label="Search the site" aria-expanded="false" aria-controls="search-panel"><i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i></button>
        <button type="button" class="icon-btn theme-toggle" aria-label="Switch to dark mode"><i class="fa-solid fa-moon" aria-hidden="true"></i></button>
        <a href="give.html" class="btn btn-gold btn-sm"${page === 'give' ? ' aria-current="page"' : ''}>Give</a>
      </div>
    </nav>
    <a class="m-bell m-account" href="members.html" aria-label="Member account"${page === 'members' ? ' aria-current="page"' : ''}><i class="fa-regular fa-circle-user" aria-hidden="true"></i></a>
    <a class="m-bell" href="events.html" aria-label="Upcoming events"><i class="fa-regular fa-bell" aria-hidden="true"></i></a>
    <button type="button" class="hamburger" aria-label="Open menu" aria-expanded="false" aria-controls="main-nav"><span></span><span></span><span></span></button>
  </div>
  <div class="search-panel" id="search-panel" role="search" aria-label="Site search">
    <label for="site-search-input" class="visually-hidden">Search sermons, events, ministries and articles</label>
    <input id="site-search-input" type="search" placeholder="Search sermons, events, ministries, articles…" autocomplete="off">
    <ul class="search-results" aria-live="polite"></ul>
  </div>
</header>`;
}

function footerHTML() {
  return `
<footer class="site-footer">
  <div class="container footer-grid">
    <div>
      <div class="footer-brand">
        <img src="${site.logo}" alt="${site.name} logo" width="52" height="52" loading="lazy">
        <span><strong>${site.name}</strong><span>${site.tagline}</span></span>
      </div>
      <p class="desc">${site.tagline}, ${site.scripture}. A Christ-centred church in Kilifi, raising disciples and sending missionaries to the nations.</p>
      <div class="footer-social">${socialLinks()}</div>
    </div>
    <nav aria-label="Footer">
      <h2>Explore</h2>
      <ul class="footer-links">
        ${[...navLinks, ...moreLinks, { href: 'members.html', label: 'Members' }, { href: 'give.html', label: 'Give' }].map((l) => `<li><a href="${l.href}">${l.label}</a></li>`).join('')}
      </ul>
    </nav>
    <div>
      <h2>Service times</h2>
      <ul class="footer-times">
        ${serviceTimes.map((s) => `<li><span>${s.day} · ${s.label}</span><span>${s.time}</span></li>`).join('')}
      </ul>
    </div>
    <div>
      <h2>Stay connected</h2>
      <ul class="footer-contact">
        <li><i class="fa-solid fa-phone" aria-hidden="true"></i><a href="tel:${site.phoneRaw}">Pastor Wesley: ${site.phone}</a></li>
        <li><i class="fa-solid fa-envelope" aria-hidden="true"></i><a href="mailto:${site.email}">${site.email}</a></li>
        <li><i class="fa-solid fa-location-dot" aria-hidden="true"></i><span>${site.location}</span></li>
      </ul>
      <form class="newsletter-form" id="newsletter-footer" data-newsletter novalidate>
        <div class="form-field">
          <label class="visually-hidden" for="newsletter-email">Email address</label>
          <input id="newsletter-email" name="email" type="email" placeholder="you@email.com" autocomplete="email">
        </div>
        <button type="submit" class="btn btn-gold btn-sm">Subscribe</button>
      </form>
      <p class="footer-note">We use your email only to send church updates. <a href="privacy.html">Privacy Policy</a></p>
    </div>
  </div>
  <div class="container footer-bottom">
    <span>&copy; ${new Date().getFullYear()} ${site.name}. All rights reserved.</span>
    <span><a href="privacy.html">Privacy Policy</a></span>
  </div>
</footer>
<button type="button" class="back-to-top" aria-label="Back to top"><i class="fa-solid fa-arrow-up" aria-hidden="true"></i></button>
<a class="whatsapp-float" href="${site.whatsapp}" target="_blank" rel="noopener noreferrer" aria-label="Chat with us on WhatsApp"><i class="fa-brands fa-whatsapp" aria-hidden="true"></i></a>`;
}

// Phone-only pieces (shown by css/mobile.css).
function tabbarHTML(page) {
  const tab = (id, href, icon, label) =>
    `<a href="${href}"${page === id ? ' aria-current="page"' : ''}><i class="${icon}" aria-hidden="true"></i>${label}</a>`;
  return `<nav class="tabbar" aria-label="Quick links">
    ${tab('home', 'index.html', 'fa-solid fa-house', 'Home')}
    ${tab('sermons', 'sermons.html', 'fa-regular fa-circle-play', 'Media')}
    ${tab('events', 'events.html', 'fa-regular fa-calendar-days', 'Events')}
    ${tab('contact', 'contact.html#prayer', 'fa-regular fa-heart', 'Prayer')}
    <button type="button" class="tab-more" aria-expanded="false" aria-controls="main-nav"><i class="fa-solid fa-bars" aria-hidden="true"></i>More</button>
  </nav>`;
}

function nextService(now = new Date()) {
  const local = new Date(now.toLocaleString('en-US', { timeZone: 'Africa/Nairobi' }));
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const start = (s) => {
    const m = s.time.match(/(\d+):(\d+)\s*(am|pm)?/);
    if (!m) return 18 * 60;
    const half = m[3] || s.time.match(/am|pm/)?.[0];
    return ((Number(m[1]) % 12) + (half === 'pm' ? 12 : 0)) * 60 + Number(m[2]);
  };
  const minutes = local.getHours() * 60 + local.getMinutes();
  for (let i = 0; i <= 7; i++) {
    const day = days[(local.getDay() + i) % 7];
    const found = serviceTimes.find((s) => s.day === day && (i > 0 || start(s) > minutes));
    if (found) return found;
  }
  return serviceTimes[0];
}

function addMobileParts(page, main) {
  document.body.insertAdjacentHTML('beforeend', tabbarHTML(page));
  const more = document.querySelector('.tab-more');
  const hamburger = document.querySelector('.hamburger');
  more.addEventListener('click', (e) => { e.stopPropagation(); hamburger.click(); });
  new MutationObserver(() => more.setAttribute('aria-expanded', hamburger.getAttribute('aria-expanded')))
    .observe(hamburger, { attributes: true, attributeFilter: ['aria-expanded'] });
  document.querySelector('.main-nav .nav-list')?.insertAdjacentHTML('beforeend', `<li class="m-only"><a href="privacy.html">Privacy Policy</a></li>
    <li class="m-only menu-social">
      <a href="${site.instagram}" target="_blank" rel="noopener"><i class="fa-brands fa-instagram" aria-hidden="true"></i> Instagram</a>
      <a href="${site.tiktok}" target="_blank" rel="noopener"><i class="fa-brands fa-tiktok" aria-hidden="true"></i> TikTok</a>
    </li>`);

  const hero = main.querySelector('.page-hero');
  if (page !== 'home') {
    (hero || main).insertAdjacentHTML('afterbegin', '<a class="m-back" href="index.html" aria-label="Go back"><i class="fa-solid fa-chevron-left" aria-hidden="true"></i></a>');
    main.querySelector('.m-back').addEventListener('click', (e) => {
      if (document.referrer.startsWith(location.origin)) { e.preventDefault(); history.back(); }
    });
    return;
  }
  const h1 = hero?.querySelector('h1');
  if (!h1) return;
  h1.innerHTML = `<span class="d-only">${h1.innerHTML}</span><span class="m-only">Welcome to ${site.name}</span>`;
  h1.insertAdjacentHTML('afterend', `<p class="m-only">${site.tagline}</p>`);
  const join = hero.querySelector('.hero-actions .btn-gold');
  join?.classList.add('d-only');
  join?.insertAdjacentHTML('afterend', '<a class="btn btn-gold m-only" href="members.html#signup">Join us</a>');
  const s = nextService();
  const card = main.querySelector('.m-next span');
  if (card) {
    const title = document.createElement('strong');
    title.textContent = `${s.day} · ${s.label}`;
    card.replaceChildren(title, s.time);
  }
}

function addStructuredData() {
  if (document.head.querySelector('script[data-cgm-ld]')) return;
  const ld = document.createElement('script');
  ld.type = 'application/ld+json';
  ld.dataset.cgmLd = '1';
  ld.textContent = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'Church',
    name: site.name,
    slogan: site.tagline,
    url: window.location.origin,
    logo: new URL(site.logo, window.location.href).href,
    telephone: site.phoneRaw,
    email: site.email,
    address: { '@type': 'PostalAddress', streetAddress: 'Opposite Mephi Hospital', addressLocality: 'Kilifi', addressCountry: 'KE' },
    sameAs: [site.facebook, site.youtube, site.instagram, site.tiktok],
  });
  document.head.appendChild(ld);
}

/**
 * Fills static markup from site.js:
 *   <a data-site="phone"></a>  <a data-site="email"></a>  <span data-site="location"></span>
 *   <a data-site="whatsapp|facebook|youtube|instagram|tiktok" href="">
 *   <ul data-service-times data-limit="6"></ul>
 */
export function fillSiteData(root = document) {
  const hrefs = {
    phone: `tel:${site.phoneRaw}`, email: `mailto:${site.email}`, whatsapp: site.whatsapp,
    facebook: site.facebook, youtube: site.youtube, instagram: site.instagram, tiktok: site.tiktok,
  };
  const texts = { phone: site.phone, email: site.email, location: site.location, name: site.name, tagline: site.tagline,
    scripture: site.scripture, theme: site.theme, themeScripture: site.themeScripture };
  root.querySelectorAll('[data-site]').forEach((el) => {
    const key = el.dataset.site;
    if (hrefs[key] && el.tagName === 'A') el.setAttribute('href', hrefs[key]);
    if (texts[key] && !el.hasAttribute('data-keep-text')) el.textContent = texts[key];
  });
  root.querySelectorAll('[data-service-times]').forEach((el) => {
    const limit = Number(el.dataset.limit) || serviceTimes.length;
    el.innerHTML = serviceTimes.slice(0, limit).map((s) => `<li><span>${s.day} · ${s.label}</span><strong>${s.time}</strong></li>`).join('');
  });
  root.querySelectorAll('[data-map]').forEach((el) => {
    el.src = `https://www.google.com/maps?q=${site.mapQuery}&output=embed`;
  });
}

/** Inserts header before <main> and footer after it. */
export function renderLayout(page, { solid = false } = {}) {
  const main = document.getElementById('main');
  if (!main) return;
  main.insertAdjacentHTML('beforebegin', headerHTML(page));
  main.insertAdjacentHTML('afterend', footerHTML());
  if (solid) document.querySelector('.site-header')?.classList.add('is-solid');
  addMobileParts(page, main);
  addStructuredData();
  fillSiteData();
}
