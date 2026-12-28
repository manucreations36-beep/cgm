// =========================================================
// resources.js — downloadable resources grouped by category
// =========================================================
import { supabase, logError } from './supabase.js';
import { loadSiteImages } from './siteImages.js';
import { escapeHTML as h } from './utilities.js';

export async function init() {
  loadSiteImages();
  const { data, error } = await supabase.from('resources').select('*').eq('published', true).order('category').order('created_at', { ascending: false });
  if (error) logError('resources', error);
  const mount = document.getElementById('resource-groups');
  if (!data?.length) {
    mount.innerHTML = '<p class="empty-note">Resources will be added here soon.</p>';
    return;
  }
  const groups = {};
  data.forEach((r) => (groups[r.category] ||= []).push(r));
  mount.innerHTML = Object.entries(groups).map(([cat, items]) => `
    <section class="resource-group reveal">
      <h2 class="h3">${h(cat)}</h2>
      <div class="grid grid-3">${items.map((r) => `
        <article class="card resource-card">
          <div class="card-body">
            <h3>${h(r.title)}</h3>
            ${r.description ? `<p class="clamp-3">${h(r.description)}</p>` : ''}
            ${r.file_url
              ? `<a class="btn btn-outline btn-sm" href="${h(r.file_url)}" target="_blank" rel="noopener noreferrer"><i class="fa-solid fa-download" aria-hidden="true"></i> Download</a>`
              : '<span class="tag">Available at the church office</span>'}
          </div>
        </article>`).join('')}</div>
    </section>`).join('');
}
