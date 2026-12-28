// =========================================================
// ministries.js, ministries list (ministries.html) and a single
// ministry (ministry.html?slug=…)
// =========================================================
import { supabase, logError, resolveImageUrl } from './supabase.js';
import { loadSiteImages } from './siteImages.js';
import { ministryCard, mount } from './render.js';
import { escapeHTML as h, getParam, paragraphs, setMeta } from './utilities.js';

export async function init(page) {
  await loadSiteImages();
  return page === 'ministry' ? detail() : list();
}

async function list() {
  const { data, error } = await supabase.from('ministries').select('*').eq('published', true).order('sort_order');
  if (error) logError('ministries', error);
  mount('[data-mount="ministries"]', data, ministryCard, 'Ministry information is being updated. Please check back soon.');
}

async function detail() {
  const body = document.getElementById('ministry-body');
  const slug = getParam('slug');
  const missing = () => {
    document.getElementById('ministry-title').textContent = 'Ministry not found';
    body.innerHTML = `<p class="empty-note">We couldn't find that ministry. <a href="ministries.html">Browse all ministries</a>.</p>`;
  };
  if (!slug) return missing();

  const { data: m, error } = await supabase.from('ministries').select('*').eq('published', true).eq('slug', slug).maybeSingle();
  if (error) logError('ministry', error);
  if (!m) return missing();

  document.getElementById('ministry-title').textContent = m.name;
  const tagline = document.getElementById('ministry-tagline');
  if (m.tagline) tagline.textContent = m.tagline; else tagline.remove();
  const image = resolveImageUrl(m.image);
  if (image) document.querySelector('.page-hero')?.style.setProperty('--hero-image', `url("${image}")`);
  setMeta({ title: `${m.name} | Christ Global Missions`, description: (m.description || m.tagline || '').slice(0, 155), image });

  const activities = (m.activities || []).filter(Boolean);
  body.innerHTML = `
    ${paragraphs(m.description)}
    ${m.mission ? `<div class="callout"><strong>Our mission</strong><p>${h(m.mission)}</p></div>` : ''}
    ${m.leader ? `<p><strong>Ministry leader:</strong> ${h(m.leader)}</p>` : ''}
    ${activities.length ? `<div><h2 class="h3">What we do</h2><ul class="check-list">${activities.map((a) => `<li>${h(a)}</li>`).join('')}</ul></div>` : ''}
    <div class="button-row"><a class="btn btn-primary" href="missions.html#volunteer">Join this ministry</a><a class="btn btn-outline" href="ministries.html">All ministries</a></div>`;
}
