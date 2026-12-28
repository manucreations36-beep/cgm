// =========================================================
// search.js — real site search across sermons, events,
// ministries and articles (published content only).
// =========================================================
import { supabase, logError } from './supabase.js';
import { escapeHTML, debounce } from './utilities.js';

const clean = (q) => q.replace(/[%,()*\\"]/g, ' ').replace(/\s+/g, ' ').trim();

export async function searchSite(query) {
  const term = clean(query);
  if (term.length < 2) return [];
  const like = `%${term}%`;
  const run = (table, cols, filter) =>
    supabase.from(table).select(cols).eq('published', true).or(filter).limit(5);

  const [sermons, events, ministries, posts] = await Promise.all([
    run('sermons', 'title,speaker', `title.ilike.${like},speaker.ilike.${like},series.ilike.${like},scripture.ilike.${like}`),
    run('events', 'title,location', `title.ilike.${like},location.ilike.${like},description.ilike.${like}`),
    run('ministries', 'name,slug,tagline', `name.ilike.${like},tagline.ilike.${like},description.ilike.${like}`),
    run('blog_posts', 'title,slug', `title.ilike.${like},excerpt.ilike.${like}`),
  ]);
  [sermons, events, ministries, posts].forEach((r) => r.error && logError('search', r.error));

  const q = encodeURIComponent(term);
  return [
    ...(sermons.data || []).map((r) => ({ type: 'Sermon', title: r.title, sub: r.speaker, href: `sermons.html?q=${q}` })),
    ...(events.data || []).map((r) => ({ type: 'Event', title: r.title, sub: r.location, href: 'events.html' })),
    ...(ministries.data || []).map((r) => ({ type: 'Ministry', title: r.name, sub: r.tagline, href: `ministry.html?slug=${encodeURIComponent(r.slug)}` })),
    ...(posts.data || []).map((r) => ({ type: 'Article', title: r.title, sub: '', href: `post.html?slug=${encodeURIComponent(r.slug)}` })),
  ];
}

export function bindSearch(input, list) {
  const render = (results, term) => {
    if (term.length < 2) { list.innerHTML = ''; return; }
    list.innerHTML = results.length
      ? results
          .map((r) => `<li><a href="${r.href}"><span class="tag">${r.type}</span><span><strong>${escapeHTML(r.title)}</strong>${r.sub ? `<small>${escapeHTML(r.sub)}</small>` : ''}</span></a></li>`)
          .join('')
      : '<li class="search-empty">No results found.</li>';
  };
  input.addEventListener(
    'input',
    debounce(async () => {
      const term = clean(input.value);
      render(await searchSite(term), term);
    }, 300)
  );
}
