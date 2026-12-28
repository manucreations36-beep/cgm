// =========================================================
// navigation.js — header behaviour: scroll state, mobile menu,
// dropdown, dark mode, and the search panel.
// =========================================================
export function initHeaderScroll() {
  const header = document.querySelector('.site-header');
  if (!header) return;
  const update = () => header.classList.toggle('is-scrolled', window.scrollY > 12);
  update();
  window.addEventListener('scroll', update, { passive: true });
}

export function initMobileMenu() {
  const hamburger = document.querySelector('.hamburger');
  const nav = document.querySelector('.main-nav');
  if (!hamburger || !nav) return;

  const scrim = document.createElement('div');
  scrim.className = 'nav-scrim';
  document.body.appendChild(scrim);

  const setOpen = (open) => {
    nav.classList.toggle('is-open', open);
    scrim.classList.toggle('is-visible', open);
    hamburger.setAttribute('aria-expanded', String(open));
    hamburger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    document.body.classList.toggle('no-scroll', open);
  };
  hamburger.addEventListener('click', () => setOpen(!nav.classList.contains('is-open')));
  scrim.addEventListener('click', () => setOpen(false));
  nav.querySelectorAll('a, .search-toggle').forEach((a) => a.addEventListener('click', () => setOpen(false)));

  // "More" dropdown
  const dropdown = nav.querySelector('.has-dropdown');
  const toggle = dropdown?.querySelector('.dropdown-toggle');
  toggle?.addEventListener('click', () => {
    const open = dropdown.classList.toggle('is-open');
    toggle.setAttribute('aria-expanded', String(open));
  });
  document.addEventListener('click', (e) => {
    if (dropdown && !dropdown.contains(e.target)) {
      dropdown.classList.remove('is-open');
      toggle?.setAttribute('aria-expanded', 'false');
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      setOpen(false);
      dropdown?.classList.remove('is-open');
      toggle?.setAttribute('aria-expanded', 'false');
    }
  });
}

export function initThemeToggle() {
  const root = document.documentElement;
  const buttons = document.querySelectorAll('.theme-toggle');
  const sync = () => {
    const dark = root.dataset.theme === 'dark';
    buttons.forEach((btn) => {
      btn.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
      const icon = btn.querySelector('i');
      if (icon) icon.className = dark ? 'fa-solid fa-sun' : 'fa-solid fa-moon';
    });
  };
  sync();
  buttons.forEach((btn) =>
    btn.addEventListener('click', () => {
      const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
      if (next === 'dark') root.dataset.theme = 'dark';
      else delete root.dataset.theme;
      try { localStorage.setItem('cgm-theme', next); } catch { /* private mode */ }
      sync();
    })
  );
}

export function initSearchPanel() {
  const toggle = document.querySelector('.search-toggle');
  const panel = document.querySelector('.search-panel');
  if (!toggle || !panel) return;
  const input = panel.querySelector('input');
  let wired = false;

  const setOpen = async (open) => {
    panel.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    if (open) {
      input.focus();
      if (!wired) {
        wired = true;
        const { bindSearch } = await import('./search.js');
        bindSearch(input, panel.querySelector('.search-results'));
      }
    }
  };
  toggle.addEventListener('click', () => setOpen(!panel.classList.contains('is-open')));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && panel.classList.contains('is-open')) {
      setOpen(false);
      toggle.focus();
    }
  });
  document.addEventListener('click', (e) => {
    if (panel.classList.contains('is-open') && !panel.contains(e.target) && !toggle.contains(e.target)) setOpen(false);
  });
}
