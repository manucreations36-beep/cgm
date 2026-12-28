// =========================================================
// render.js — HTML templates for content cards, shared by the
// Home page and the dedicated Sermons / Events / Blog / … pages.
// Every value from the database is escaped.
// =========================================================
import { resolveImageUrl } from './supabase.js';
import { escapeHTML as h, formatDate } from './utilities.js';

const FALLBACKS = {
  sermon: 'assets/images/sermon-placeholder.jpg',
  event: 'assets/images/event-placeholder.jpg',
  blog: 'assets/images/blog-placeholder.jpg',
  avatar: 'assets/images/avatar-placeholder.jpg',
};
export const imageOr = (value, kind) => resolveImageUrl(value) || FALLBACKS[kind];

export function ministryCard(m) {
  const img = resolveImageUrl(m.image);
  return `<article class="card ministry-card reveal">
    ${img ? `<div class="media-thumb"><img src="${h(img)}" alt="${h(m.name)}" loading="lazy"></div>` : ''}
    <div class="card-body">
      <h3>${h(m.name)}</h3>
      ${m.tagline ? `<p class="tagline">${h(m.tagline)}</p>` : ''}
      ${m.description ? `<p class="clamp-3">${h(m.description)}</p>` : ''}
      <a class="link-arrow" href="ministry.html?slug=${encodeURIComponent(m.slug)}">Learn more <span aria-hidden="true">→</span></a>
    </div>
  </article>`;
}

export function sermonCard(s, fallbackImage) {
  const thumb = resolveImageUrl(s.thumbnail) || fallbackImage || FALLBACKS.sermon;
  return `<article class="card sermon-card reveal" id="${h(s.slug || s.id)}">
    <div class="media-thumb"><img src="${h(thumb)}" alt="${h(s.title)}" loading="lazy"></div>
    <div class="card-body">
      ${s.series ? `<p class="kicker">${h(s.series)}</p>` : ''}
      <h3>${h(s.title)}</h3>
      <p class="card-meta">${h(s.speaker)} · ${formatDate(s.date_preached)}</p>
      ${s.scripture ? `<p class="scripture">${h(s.scripture)}</p>` : ''}
      <div class="card-actions">
        ${s.youtube_url ? `<a class="link-arrow" href="${h(s.youtube_url)}" target="_blank" rel="noopener noreferrer">Watch on YouTube <span aria-hidden="true">→</span></a>` : ''}
        ${s.notes_url ? `<a class="link-arrow" href="${h(s.notes_url)}" target="_blank" rel="noopener noreferrer"><i class="fa-solid fa-download" aria-hidden="true"></i> Notes</a>` : ''}
        <button type="button" class="link-arrow" data-share="${h(s.slug || s.id)}" data-share-title="${h(s.title)}"><i class="fa-solid fa-share-nodes" aria-hidden="true"></i> Share</button>
      </div>
    </div>
  </article>`;
}

export function eventCard(e, { register = false } = {}) {
  const d = new Date(e.event_date);
  const img = resolveImageUrl(e.image);
  return `<article class="card event-card reveal" id="${h(e.slug || e.id)}">
    <div class="media-thumb">
      <img src="${h(img || FALLBACKS.event)}" alt="${h(e.title)}" loading="lazy">
      <div class="date-badge"><span class="d">${d.getDate()}</span><span class="m">${d.toLocaleString('en-KE', { month: 'short' })}</span></div>
    </div>
    <div class="card-body">
      ${e.category ? `<span class="tag">${h(e.category)}</span>` : ''}
      <h3>${h(e.title)}</h3>
      <p class="card-meta"><i class="fa-regular fa-calendar" aria-hidden="true"></i> ${formatDate(e.event_date)}</p>
      ${e.location ? `<p class="card-meta"><i class="fa-solid fa-location-dot" aria-hidden="true"></i> ${h(e.location)}</p>` : ''}
      ${e.description ? `<p class="clamp-3">${h(e.description)}</p>` : ''}
      ${register ? `<div class="card-actions"><button type="button" class="btn btn-outline btn-sm" data-register="${h(e.id)}">Register</button>${e.registration_link ? `<a class="link-arrow" href="${h(e.registration_link)}" target="_blank" rel="noopener noreferrer">More info <span aria-hidden="true">→</span></a>` : ''}</div>` : ''}
    </div>
  </article>`;
}

export function postCard(p) {
  return `<article class="card post-card reveal">
    <div class="media-thumb"><img src="${h(imageOr(p.featured_image, 'blog'))}" alt="${h(p.title)}" loading="lazy"></div>
    <div class="card-body">
      <p class="kicker">${h(p.category)}</p>
      <h3><a href="post.html?slug=${encodeURIComponent(p.slug)}">${h(p.title)}</a></h3>
      <p class="card-meta">${h(p.author || 'CGM')} · ${formatDate(p.created_at)}</p>
      ${p.excerpt ? `<p class="clamp-3">${h(p.excerpt)}</p>` : ''}
      <a class="link-arrow" href="post.html?slug=${encodeURIComponent(p.slug)}">Read article <span aria-hidden="true">→</span></a>
    </div>
  </article>`;
}

export function testimonialCard(t) {
  return `<figure class="card testimonial-card reveal">
    <i class="fa-solid fa-quote-left" aria-hidden="true"></i>
    <blockquote>${h(t.testimony)}</blockquote>
    <figcaption><strong>${h(t.member_name)}</strong>${t.role ? `<span>${h(t.role)}</span>` : ''}</figcaption>
  </figure>`;
}

export function galleryFigure(g) {
  const url = resolveImageUrl(g.image);
  return `<figure class="gallery-item reveal-scale">
    <a href="${h(url)}" data-lightbox><img src="${h(url)}" alt="${h(g.title || 'Christ Global Missions photo')}" loading="lazy"></a>
    ${g.title ? `<figcaption>${h(g.title)}</figcaption>` : ''}
  </figure>`;
}

/** Puts cards (or an empty note) into a mount element. Returns true if anything was shown. */
export function mount(selector, rows, template, emptyMessage) {
  const el = document.querySelector(selector);
  if (!el) return false;
  if (!rows?.length) {
    el.innerHTML = emptyMessage ? `<p class="empty-note">${h(emptyMessage)}</p>` : '';
    return false;
  }
  el.innerHTML = rows.map(template).join('');
  return true;
}

export function hideSection(name, hidden = true) {
  const el = document.querySelector(`[data-section="${name}"]`);
  if (el) el.hidden = hidden;
}
