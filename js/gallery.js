// =========================================================
// gallery.js — photo gallery; categories come from the data itself
// =========================================================
import { supabase, logError } from './supabase.js';
import { loadSiteImages } from './siteImages.js';
import { galleryFigure, mount } from './render.js';
import { escapeHTML as h } from './utilities.js';

export async function init() {
  loadSiteImages();
  const { data, error } = await supabase.from('gallery').select('*').eq('published', true).order('uploaded_at', { ascending: false });
  if (error) logError('gallery', error);
  const items = data || [];

  const categories = ['All', ...new Set(items.map((i) => i.category).filter(Boolean))];
  const filters = document.querySelector('[data-mount="filters"]');
  filters.hidden = categories.length < 3; // nothing to filter with one category
  filters.innerHTML = categories
    .map((c, i) => `<button type="button" class="${i === 0 ? 'is-active' : ''}" aria-pressed="${i === 0}" data-cat="${h(c)}">${h(c)}</button>`)
    .join('');

  const show = (cat) =>
    mount('[data-mount="grid"]', cat === 'All' ? items : items.filter((i) => i.category === cat), galleryFigure, 'No photos in this category yet.');
  filters.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-cat]');
    if (!btn) return;
    filters.querySelectorAll('button').forEach((b) => { b.classList.toggle('is-active', b === btn); b.setAttribute('aria-pressed', String(b === btn)); });
    show(btn.dataset.cat);
  });
  show('All');
}
