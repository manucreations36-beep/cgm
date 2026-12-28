// =========================================================
// utilities.js — small helpers shared by every page
// =========================================================

/** Escape text before putting it into innerHTML (prevents XSS from CMS content). */
export function escapeHTML(value = '') {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatDate(value, opts = { year: 'numeric', month: 'long', day: 'numeric' }) {
  if (!value) return '';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-KE', opts);
}

export function formatDateTime(value) {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('en-KE', { dateStyle: 'medium', timeStyle: 'short' });
}

export function debounce(fn, delay = 300) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

/** Single place for page redirects (lets automated tests observe them). */
export function redirect(url) {
  if (typeof window.__navigate === 'function') return window.__navigate(url);
  window.location.replace(url);
}

export function getParam(name) {
  return new URLSearchParams(window.location.search).get(name);
}

export function slugify(text = '') {
  return String(text).toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);
}

/** Plain text with blank-line paragraphs → safe <p> markup. */
export function paragraphs(text = '', cls = '') {
  return String(text ?? '')
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p${cls ? ` class="${cls}"` : ''}>${escapeHTML(p).replace(/\n/g, '<br>')}</p>`)
    .join('');
}

/** YouTube link → embeddable URL (or null). */
export function youtubeEmbed(url) {
  if (!url) return null;
  const id = String(url).match(/(?:v=|youtu\.be\/|embed\/|shorts\/|live\/)([\w-]{6,})/)?.[1];
  return id ? `https://www.youtube-nocookie.com/embed/${id}` : null;
}

export function emptyNote(message) {
  return `<p class="empty-note">${escapeHTML(message)}</p>`;
}

/** Update <title> and meta tags for pages whose content comes from the database. */
export function setMeta({ title, description, image } = {}) {
  if (title) {
    document.title = title;
    setTag('meta[property="og:title"]', 'content', title);
  }
  if (description) {
    setTag('meta[name="description"]', 'content', description);
    setTag('meta[property="og:description"]', 'content', description);
  }
  if (image) setTag('meta[property="og:image"]', 'content', image);
}
function setTag(selector, attr, value) {
  let el = document.head.querySelector(selector);
  if (!el) {
    el = document.createElement('meta');
    const m = selector.match(/\[(name|property)="([^"]+)"\]/);
    if (m) el.setAttribute(m[1], m[2]);
    document.head.appendChild(el);
  }
  el.setAttribute(attr, value);
}

/** Keeps <link rel="canonical"> correct on every page (and per-record pages). */
export function setCanonical() {
  let link = document.head.querySelector('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.rel = 'canonical';
    document.head.appendChild(link);
  }
  const url = new URL(window.location.href);
  url.hash = '';
  link.href = url.toString();
}

// ---------- Toast ----------
let toastTimer;
export function showToast(message, type = 'success') {
  let toast = document.querySelector('.toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.className = 'toast';
    toast.setAttribute('role', 'status');
    toast.setAttribute('aria-live', 'polite');
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.dataset.type = type;
  toast.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('is-visible'), 4500);
}

// ---------- Reveal on scroll ----------
// Watches the whole page (including content added later by Supabase calls),
// so dynamically-rendered cards are always revealed.
const REVEAL_SELECTOR = '.reveal, .reveal-left, .reveal-right, .reveal-scale, .reveal-stagger';
export function initReveal() {
  if (!('IntersectionObserver' in window)) {
    document.querySelectorAll(REVEAL_SELECTOR).forEach((el) => el.classList.add('is-visible'));
    return;
  }
  const seen = new WeakSet();
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.1, rootMargin: '0px 0px -30px 0px' }
  );
  const observe = (el) => {
    if (seen.has(el)) return;
    seen.add(el);
    io.observe(el);
  };
  const scan = (node) => {
    if (!(node instanceof Element)) return;
    if (node.matches(REVEAL_SELECTOR)) observe(node);
    node.querySelectorAll(REVEAL_SELECTOR).forEach(observe);
  };
  scan(document.body);
  new MutationObserver((mutations) => mutations.forEach((m) => m.addedNodes.forEach(scan))).observe(document.body, {
    childList: true,
    subtree: true,
  });
}

// ---------- Back to top ----------
export function initBackToTop() {
  const btn = document.querySelector('.back-to-top');
  if (!btn) return;
  const toggle = () => btn.classList.toggle('is-visible', window.scrollY > 600);
  window.addEventListener('scroll', toggle, { passive: true });
  toggle();
  btn.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
}

// ---------- Lightbox (one overlay, delegated so it works for dynamic galleries) ----------
export function initLightbox() {
  let overlay;
  const build = () => {
    overlay = document.createElement('div');
    overlay.className = 'lightbox';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', 'Image viewer');
    overlay.innerHTML =
      '<button class="lightbox-close" aria-label="Close image viewer"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button><figure><img alt=""><figcaption></figcaption></figure>';
    document.body.appendChild(overlay);
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay || e.target.closest('.lightbox-close')) close();
    });
  };
  const open = (src, alt) => {
    if (!overlay) build();
    const img = overlay.querySelector('img');
    img.src = src;
    img.alt = alt || '';
    overlay.querySelector('figcaption').textContent = alt || '';
    overlay.classList.add('is-open');
    document.body.classList.add('no-scroll');
    overlay.querySelector('.lightbox-close').focus();
  };
  const close = () => {
    if (!overlay) return;
    overlay.classList.remove('is-open');
    document.body.classList.remove('no-scroll');
  };
  document.addEventListener('click', (e) => {
    const trigger = e.target.closest?.('[data-lightbox]');
    if (!trigger) return;
    e.preventDefault();
    const img = trigger.querySelector('img');
    open(trigger.getAttribute('href') || img?.src, img?.alt);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') close();
  });
}
