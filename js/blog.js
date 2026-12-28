// =========================================================
// blog.js — article list (blog.html) and single article (post.html?slug=…)
// =========================================================
import { supabase, logError, resolveImageUrl } from './supabase.js';
import { loadSiteImages } from './siteImages.js';
import { postCard } from './render.js';
import { escapeHTML as h, debounce, formatDate, getParam, paragraphs, setMeta, showToast } from './utilities.js';

export async function init(page) {
  loadSiteImages();
  return page === 'post' ? post() : list();
}

async function list() {
  const { data, error } = await supabase.from('blog_posts').select('*').eq('published', true).order('created_at', { ascending: false });
  if (error) logError('blog', error);
  const posts = data || [];

  const category = document.getElementById('blog-category');
  [...new Set(posts.map((p) => p.category).filter(Boolean))].sort()
    .forEach((c) => category.insertAdjacentHTML('beforeend', `<option value="${h(c)}">${h(c)}</option>`));
  category.hidden = category.options.length < 3;

  const search = document.getElementById('blog-search');
  const grid = document.getElementById('blog-grid');
  const render = () => {
    const q = search.value.toLowerCase().trim();
    const rows = posts.filter((p) => (!category.value || p.category === category.value) &&
      (!q || `${p.title} ${p.excerpt ?? ''} ${p.author ?? ''}`.toLowerCase().includes(q)));
    grid.innerHTML = rows.length ? rows.map(postCard).join('')
      : `<p class="empty-note">${posts.length ? 'No articles match your search.' : 'Articles and devotionals will be posted here soon.'}</p>`;
  };
  search.addEventListener('input', debounce(render, 200));
  category.addEventListener('change', render);
  render();
}

async function post() {
  const body = document.getElementById('post-body');
  const slug = getParam('slug');
  const missing = () => {
    document.getElementById('post-title').textContent = 'Article not found';
    body.innerHTML = '<p class="empty-note">We couldn\'t find that article. <a href="blog.html">Back to the blog</a>.</p>';
  };
  if (!slug) return missing();
  const { data: p, error } = await supabase.from('blog_posts').select('*').eq('published', true).eq('slug', slug).maybeSingle();
  if (error) logError('post', error);
  if (!p) return missing();

  document.getElementById('post-category').textContent = p.category;
  document.getElementById('post-title').textContent = p.title;
  document.getElementById('post-meta').textContent = `${p.author || 'Christ Global Missions'} · ${formatDate(p.created_at)}`;
  const image = resolveImageUrl(p.featured_image);
  if (image) document.querySelector('.page-hero')?.style.setProperty('--hero-image', `url("${image}")`);
  setMeta({ title: `${p.title} — Christ Global Missions`, description: (p.excerpt || p.content || '').slice(0, 155), image });
  body.innerHTML = paragraphs(p.content);

  const url = location.href;
  const text = encodeURIComponent(`${p.title} — ${url}`);
  document.getElementById('post-share').innerHTML = `
    <span>Share:</span>
    <a class="icon-btn" href="https://wa.me/?text=${text}" target="_blank" rel="noopener noreferrer" aria-label="Share on WhatsApp"><i class="fa-brands fa-whatsapp" aria-hidden="true"></i></a>
    <a class="icon-btn" href="https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}" target="_blank" rel="noopener noreferrer" aria-label="Share on Facebook"><i class="fa-brands fa-facebook-f" aria-hidden="true"></i></a>
    <button type="button" class="icon-btn" id="copy-link" aria-label="Copy link"><i class="fa-solid fa-link" aria-hidden="true"></i></button>`;
  document.getElementById('copy-link').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(url); showToast('Link copied to clipboard'); } catch { /* ignore */ }
  });
}
