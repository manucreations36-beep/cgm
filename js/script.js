// =========================================================
// script.js — entry point loaded by EVERY page.
//   1. renders the shared header/footer
//   2. wires up site-wide behaviour
//   3. loads the page's own module (chosen by <body data-page="…">)
//
// IMPORTANT: this file must NOT statically import anything that depends on
// Supabase (forms.js, siteImages.js, supabase.js…). Those load from a CDN; if
// they fail, the menu and footer must still appear. They are loaded below,
// each one isolated, so a failure only affects the data-driven parts.
// =========================================================
import { CONFIG } from './config.js';
import { renderLayout } from './layout.js';
import { initHeaderScroll, initMobileMenu, initThemeToggle, initSearchPanel } from './navigation.js';
import { initReveal, initBackToTop, initLightbox, setCanonical } from './utilities.js';

// Each page's code is only downloaded on that page.
const PAGES = {
  home: () => import('./home.js'),
  ministries: () => import('./ministries.js'),
  ministry: () => import('./ministries.js'),
  sermons: () => import('./sermons.js'),
  events: () => import('./events.js'),
  missions: () => import('./missions.js'),
  'spirit-life': () => import('./spirit-life.js'),
  gallery: () => import('./gallery.js'),
  blog: () => import('./blog.js'),
  post: () => import('./blog.js'),
  resources: () => import('./resources.js'),
  give: () => import('./donate.js'),
  contact: () => import('./contact.js'),
  members: () => import('./members.js'),
  login: () => import('./login.js'),
  admin: () => import('./admin.js'),
};

const ready = (fn) =>
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', fn, { once: true }) : fn();

function hideLoader() {
  const hide = () => document.querySelector('.page-loader')?.classList.add('is-hidden');
  hide();
}

async function logPageView() {
  try {
    const { supabase } = await import('./supabase.js');
    await supabase.from('page_views').insert({
      path: window.location.pathname.split('/').pop() || 'index.html',
      referrer: document.referrer || null,
    });
  } catch { /* analytics must never break the page */ }
}

/** Runs optional, Supabase-dependent setup without ever breaking the page shell. */
async function optional(label, work) {
  try {
    await work();
  } catch (error) {
    console.error(`[CGM] ${label} could not start:`, error);
  }
}

/** Replaces endless "Loading…" placeholders with an honest message. */
function showLoadFailure() {
  const message = 'We couldn’t load this content right now. Please refresh the page, or try again shortly.';
  document.querySelectorAll('.empty-note, .gate .muted').forEach((el) => {
    if (/^Loading/i.test(el.textContent.trim())) el.textContent = message;
  });
  const auth = document.getElementById('auth-message');
  if (auth) { auth.textContent = message; auth.hidden = false; }
}

ready(async () => {
  window.__cgmBooted = true; // tells the page's safety-net notice that scripts are running
  const body = document.body;
  const page = body.dataset.page || '';
  const bare = body.dataset.layout === 'bare'; // login + admin have their own chrome

  if (!bare) {
    renderLayout(page, { solid: body.dataset.header === 'solid' });
    initHeaderScroll();
    initMobileMenu();
    initSearchPanel();
    initBackToTop();
    initLightbox();
    setCanonical();
    optional('newsletter form', async () => (await import('./forms.js')).bindNewsletter());
    optional('website images', async () => (await import('./siteImages.js')).loadSiteImages());
  }
  initThemeToggle();
  initReveal();
  hideLoader();
  if (CONFIG.features.analytics && !bare) logPageView();

  const load = PAGES[page];
  if (load) {
    try {
      const module = await load();
      await module.init?.(page);
    } catch (error) {
      console.error(`[CGM] Could not start the "${page}" page:`, error);
      showLoadFailure();
    }
  }
});
