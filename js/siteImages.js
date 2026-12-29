// =========================================================
// siteImages.js, applies the editable "Website images" (managed in
// Admin → Website images) to any element with data-site-image="slot".
//   <img data-site-image="home_welcome" src="fallback.jpg">   → sets src
//   <section data-site-image="about_hero" class="page-hero">  → sets --hero-image
// Without a saved image the markup's own fallback stays in place.
// =========================================================
import { supabase, logError, resolveImageUrl } from './supabase.js';

let cache = {};
let promise;

/** Loads once; later callers get the same promise. */
export function loadSiteImages() {
  promise ||= (async () => {
    const { data, error } = await supabase.from('site_images').select('slot,image_url,alt_text');
    if (error) logError('site_images', error);
    cache = Object.fromEntries((data || []).map((r) => [r.slot, r]));
    applySiteImages();
    await startSlides(); // optional: a missing hero_slides table just means no slides
    return cache;
  })();
  return promise;
}

/** Synchronous lookup (call after `await loadSiteImages()`). */
export const getSiteImage = (slot, fallback = '') => resolveImageUrl(cache[slot]?.image_url) || fallback;

export function applySiteImages(root = document) {
  root.querySelectorAll('[data-site-image]').forEach((el) => {
    const record = cache[el.dataset.siteImage];
    const url = resolveImageUrl(record?.image_url);
    if (!url) return;
    if (el.tagName === 'IMG') {
      el.src = url;
      el.classList.remove('is-logo');
      if (record.alt_text && !el.getAttribute('alt')) el.alt = record.alt_text;
    } else {
      el.style.setProperty('--hero-image', `url("${url.replace(/"/g, '%22')}")`);
    }
  });
}

async function startSlides(root = document) {
  const heroes = [...root.querySelectorAll('[data-site-image$="_hero"]')];
  if (!heroes.length) return;
  const { data, error } = await supabase.from('hero_slides').select('slot,image_url').order('created_at');
  if (error) return logError('hero_slides', error);
  heroes.forEach((el) => {
    const urls = (data || []).filter((r) => r.slot === el.dataset.siteImage).map((r) => resolveImageUrl(r.image_url)).filter(Boolean);
    if (urls.length) slideshow(el, urls);
  });
}

function slideshow(el, urls) {
  let current = 0;
  let timer;
  const dots = document.createElement('div');
  dots.className = 'hero-dots';
  const show = (i) => {
    current = i;
    el.style.setProperty('--hero-image', `url("${urls[i].replace(/"/g, '%22')}")`);
    [...dots.children].forEach((d, n) => d.setAttribute('aria-current', String(n === i)));
  };
  if (urls.length > 1) {
    urls.forEach((_, i) => {
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.setAttribute('aria-label', `Show slide ${i + 1}`);
      dot.addEventListener('click', () => { clearInterval(timer); show(i); }); // choosing a slide stops autoplay
      dots.append(dot);
    });
    el.append(dots);
    if (!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      // Rotate only once the visitor scrolls, taps or types, so later slides don't slow the first load.
      const events = ['pointerdown', 'pointermove', 'keydown', 'scroll', 'touchstart'];
      const start = () => {
        events.forEach((n) => window.removeEventListener(n, start));
        timer = setInterval(() => show((current + 1) % urls.length), 5000);
      };
      events.forEach((n) => window.addEventListener(n, start, { passive: true }));
      dots.addEventListener('click', () => events.forEach((n) => window.removeEventListener(n, start)));
    }
  }
  show(0);
}
