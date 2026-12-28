// =========================================================
// home.js — Home page: live ministries, sermons, events,
// testimonies, gallery strip and latest articles.
// =========================================================
import { supabase, logError } from './supabase.js';
import { CONFIG } from './config.js';
import { loadSiteImages, getSiteImage } from './siteImages.js';
import { escapeHTML } from './utilities.js';
import { ministryCard, sermonCard, eventCard, postCard, testimonialCard, galleryFigure, mount, hideSection } from './render.js';

export async function init() {
  await loadSiteImages();
  const now = new Date().toISOString();
  const from = (table, cols) => supabase.from(table).select(cols);

  const [ministries, sermons, events, testimonials, gallery, posts, announcement] = await Promise.all([
    from('ministries', 'id,name,slug,tagline,image,description').eq('published', true).order('sort_order').limit(6),
    from('sermons', 'id,title,slug,speaker,date_preached,thumbnail,scripture,youtube_url,series,notes_url')
      .eq('published', true).order('date_preached', { ascending: false }).limit(3),
    from('events', 'id,title,slug,event_date,end_date,location,image,category,description')
      .eq('published', true).or(`event_date.gte.${now},end_date.gte.${now}`).order('event_date').limit(3),
    from('testimonials', 'id,member_name,role,testimony,image').eq('approved', true).order('created_at', { ascending: false }).limit(3),
    from('gallery', 'id,title,image,category').eq('published', true).order('uploaded_at', { ascending: false }).limit(8),
    from('blog_posts', 'id,title,slug,excerpt,featured_image,category,created_at,author')
      .eq('published', true).order('created_at', { ascending: false }).limit(3),
    from('announcements', 'id,title,body').eq('published', true).eq('featured', true).order('created_at', { ascending: false }).limit(1),
  ]);
  [ministries, sermons, events, testimonials, gallery, posts, announcement].forEach((r, i) =>
    r.error && logError(['ministries', 'sermons', 'events', 'testimonials', 'gallery', 'posts', 'announcements'][i], r.error));

  const note = announcement.data?.[0];
  const banner = document.querySelector('[data-mount="announcement"]');
  if (note && banner) {
    banner.innerHTML = `<div class="announcement" role="region" aria-label="Announcement"><div class="container"><i class="fa-solid fa-bullhorn" aria-hidden="true"></i><strong>${escapeHTML(note.title)}</strong><span>${escapeHTML(note.body)}</span></div></div>`;
  }

  mount('[data-mount="ministries"]', ministries.data, ministryCard, 'Ministry information is coming soon.');
  const sermonFallback = getSiteImage('default_sermon');
  mount('[data-mount="sermons"]', sermons.data, (s) => sermonCard(s, sermonFallback), 'Sermons will appear here soon.');
  mount('[data-mount="events"]', events.data, (e) => eventCard(e), 'No events scheduled right now — please check back soon.');

  // Optional sections disappear entirely when there is nothing to show.
  hideSection('testimonials', !mount('[data-mount="testimonials"]', testimonials.data, testimonialCard));
  hideSection('gallery', !mount('[data-mount="gallery"]', gallery.data, galleryFigure));
  hideSection('posts', !mount('[data-mount="posts"]', posts.data, postCard));

  // Social feeds (lazy, optional)
  if (CONFIG.features.facebookFeed) import('./facebook.js').then((m) => m.initFacebookFeed());
  if (CONFIG.features.youtubeFeed) import('./youtube.js').then((m) => m.loadLatestVideos());
}
