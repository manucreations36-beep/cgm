// =========================================================
// siteImages.js — applies the editable "Website images" (managed in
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
