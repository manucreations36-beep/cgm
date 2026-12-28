// =========================================================
// sermons.js — searchable sermon archive with filters,
// a featured embedded video, notes download and sharing.
// =========================================================
import { supabase, logError } from './supabase.js';
import { loadSiteImages, getSiteImage } from './siteImages.js';
import { sermonCard } from './render.js';
import { escapeHTML as h, debounce, formatDate, getParam, showToast, youtubeEmbed } from './utilities.js';

let all = [];
const $ = (id) => document.getElementById(id);
const FILTERS = [['filter-speaker', 'speaker'], ['filter-series', 'series'], ['filter-topic', 'topic'], ['filter-scripture', 'scripture']];
const yearOf = (s) => String(new Date(s.date_preached).getFullYear());

export async function init() {
  await loadSiteImages();
  const { data, error } = await supabase.from('sermons').select('*').eq('published', true).order('date_preached', { ascending: false });
  if (error) logError('sermons', error);
  all = data || [];

  FILTERS.forEach(([id, key]) => fillSelect($(id), [...new Set(all.map((s) => s[key]).filter(Boolean))].sort()));
  fillSelect($('filter-year'), [...new Set(all.map(yearOf))].sort().reverse());

  const q = getParam('q');
  if (q) $('sermon-search').value = q;

  const rerender = () => render();
  $('sermon-search').addEventListener('input', debounce(rerender, 200));
  [...FILTERS.map(([id]) => id), 'filter-year'].forEach((id) => $(id).addEventListener('change', rerender));
  $('sermon-reset').addEventListener('click', () => {
    $('sermon-search').value = '';
    [...FILTERS.map(([id]) => id), 'filter-year'].forEach((id) => ($(id).value = ''));
    render();
  });
  document.addEventListener('click', onShare);
  render();
}

function fillSelect(select, values) {
  values.forEach((v) => select.insertAdjacentHTML('beforeend', `<option value="${h(v)}">${h(v)}</option>`));
}

function filtered() {
  const q = $('sermon-search').value.toLowerCase().trim();
  return all.filter((s) => {
    if (q && !`${s.title} ${s.speaker} ${s.series ?? ''} ${s.topic ?? ''} ${s.scripture ?? ''} ${s.description ?? ''}`.toLowerCase().includes(q)) return false;
    for (const [id, key] of FILTERS) { const v = $(id).value; if (v && s[key] !== v) return false; }
    const year = $('filter-year').value;
    return !year || yearOf(s) === year;
  });
}

function render() {
  const list = filtered();
  $('sermon-count').textContent = `${list.length} message${list.length === 1 ? '' : 's'}`;

  const featured = list.find((s) => youtubeEmbed(s.youtube_url));
  const featuredEl = $('sermon-featured');
  if (featured) {
    featuredEl.hidden = false;
    featuredEl.innerHTML = `<div class="video-frame"><iframe src="${h(youtubeEmbed(featured.youtube_url))}" title="${h(featured.title)}" loading="lazy"
        allow="accelerometer; clipboard-write; encrypted-media; picture-in-picture" allowfullscreen></iframe></div>
      <h2>${h(featured.title)}</h2>
      <p class="card-meta">${h(featured.speaker)} · ${formatDate(featured.date_preached)}${featured.scripture ? ` · ${h(featured.scripture)}` : ''}</p>
      ${featured.description ? `<p>${h(featured.description)}</p>` : ''}
      <div class="card-actions">
        <a class="link-arrow" href="${h(featured.youtube_url)}" target="_blank" rel="noopener noreferrer">Watch on YouTube <span aria-hidden="true">→</span></a>
        ${featured.notes_url ? `<a class="link-arrow" href="${h(featured.notes_url)}" target="_blank" rel="noopener noreferrer"><i class="fa-solid fa-download" aria-hidden="true"></i> Notes</a>` : ''}
        <button type="button" class="link-arrow" data-share="${h(featured.slug || featured.id)}" data-share-title="${h(featured.title)}"><i class="fa-solid fa-share-nodes" aria-hidden="true"></i> Share</button>
      </div>`;
  } else {
    featuredEl.hidden = true;
    featuredEl.innerHTML = '';
  }

  const rest = list.filter((s) => s !== featured);
  const grid = $('sermon-grid');
  const fallback = getSiteImage('default_sermon');
  grid.innerHTML = rest.length
    ? rest.map((s) => sermonCard(s, fallback)).join('')
    : featured ? '' : `<p class="empty-note">${all.length ? 'No sermons match your search.' : 'Sermons will appear here soon.'}</p>`;
}

async function onShare(e) {
  const btn = e.target.closest?.('[data-share]');
  if (!btn) return;
  const url = `${location.origin}${location.pathname}#${btn.dataset.share}`;
  const title = btn.dataset.shareTitle;
  try {
    if (navigator.share) await navigator.share({ title, url });
    else { await navigator.clipboard.writeText(url); showToast('Link copied to clipboard'); }
  } catch { /* user cancelled */ }
}
