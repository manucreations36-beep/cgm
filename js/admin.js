// =========================================================
// admin.js — staff dashboard shell: access check, navigation,
// dashboard counts, users & roles, optional analytics.
// Screens: admin-crud.js · admin-inbox.js · admin-images.js
// =========================================================
import { supabase, logError } from './supabase.js';
import { CONFIG, isConfigured } from './config.js';
import { getSession, getMyRoles, signOut, ROLE_LABELS, ALL_ROLES } from './auth.js';
import { adminTables, inboxTables } from './admin-schema.js';
import { renderCrud } from './admin-crud.js';
import { renderInbox } from './admin-inbox.js';
import { renderImages } from './admin-images.js';
import { renderMembers } from './admin-members.js';
import { errorRow, emptyRow } from './admin-ui.js';
import { escapeHTML as h, showToast, redirect } from './utilities.js';
import { site } from './site.js';

const app = () => document.getElementById('admin-app');
const state = { session: null, roles: [], isSuper: false, canManageMembers: false };

// ---------- full-page notices ----------
function gate(title, message, extra = '') {
  app().innerHTML = `<div class="gate"><div class="gate-card">
    <img src="${site.logo}" alt="" width="72" height="72"><h1>${h(title)}</h1><p>${message}</p>${extra}</div></div>`;
}

export async function init() {
  if (!isConfigured()) {
    return gate('Almost there', 'Supabase is not connected yet. Open <code>js/config.js</code> and add your project URL and publishable key.', '<a class="btn btn-outline" href="index.html">Back to the website</a>');
  }
  const session = await getSession();
  if (!session) return redirect('login.html');

  state.session = session;
  state.roles = await getMyRoles(session.user.id);
  state.isSuper = state.roles.includes('super_admin');
  state.canManageMembers = state.isSuper || state.roles.includes('pastor'); // leaders only (the database enforces this too)

  if (!state.roles.length) {
    gate('No access yet',
      `You're signed in as <strong>${h(session.user.email)}</strong>, but this account has not been given a staff role. Ask a Super admin to grant you access, then refresh this page.`,
      '<button type="button" class="btn btn-primary" id="gate-signout">Sign out</button>');
    document.getElementById('gate-signout').addEventListener('click', signOut);
    return;
  }
  buildShell();
  window.addEventListener('hashchange', route);
  route();
}

// ---------- shell ----------
function navItem(hash, icon, label) {
  return `<a href="#${hash}" data-nav="${hash}"><i class="fa-solid ${icon}" aria-hidden="true"></i><span>${h(label)}</span></a>`;
}

function buildShell() {
  const name = state.session.user.user_metadata?.fullname || state.session.user.email;
  app().innerHTML = `
    <aside class="admin-sidebar" id="admin-sidebar">
      <a class="admin-brand" href="index.html"><img src="${site.logo}" alt="" width="40" height="40"><span><strong>CGM Admin</strong><small>Content manager</small></span></a>
      <nav aria-label="Admin sections">
        ${navItem('dashboard', 'fa-gauge-high', 'Dashboard')}
        <p class="nav-group">Website content</p>
        ${Object.entries(adminTables).filter(([, t]) => !t.leadersOnly).map(([k, t]) => navItem(`t/${k}`, t.icon, t.label)).join('')}
        ${navItem('images', 'fa-image', 'Website images')}
        <p class="nav-group">Responses</p>
        ${navItem('inbox', 'fa-inbox', 'Inbox')}
        ${state.canManageMembers ? `<p class="nav-group">Members area</p>${navItem('members', 'fa-people-group', 'Members')}${navItem('t/member_posts', adminTables.member_posts.icon, adminTables.member_posts.label)}` : ''}
        ${state.isSuper ? `<p class="nav-group">Administration</p>${navItem('users', 'fa-users-gear', 'Users & roles')}` : ''}
        ${CONFIG.features.analytics ? navItem('analytics', 'fa-chart-line', 'Analytics') : ''}
      </nav>
    </aside>
    <div class="admin-main">
      <header class="admin-topbar">
        <button type="button" class="icon-btn admin-menu-btn" aria-label="Toggle menu" aria-controls="admin-sidebar" aria-expanded="false"><i class="fa-solid fa-bars" aria-hidden="true"></i></button>
        <h1 id="admin-title">Dashboard</h1>
        <div class="admin-user">
          <span class="admin-user-name">${h(name)}</span>
          ${state.roles.map((r) => `<span class="role-chip">${h(ROLE_LABELS[r] || r)}</span>`).join('')}
          <a class="btn btn-outline btn-sm" href="index.html" target="_blank" rel="noopener">View site</a>
          <button type="button" class="btn btn-ghost btn-sm" id="admin-signout">Sign out</button>
        </div>
      </header>
      <main id="admin-content" tabindex="-1"></main>
    </div>`;

  document.getElementById('admin-signout').addEventListener('click', signOut);
  const menu = app().querySelector('.admin-menu-btn');
  const sidebar = document.getElementById('admin-sidebar');
  menu.addEventListener('click', () => {
    const open = sidebar.classList.toggle('is-open');
    menu.setAttribute('aria-expanded', String(open));
  });
  sidebar.addEventListener('click', (e) => { if (e.target.closest('a')) sidebar.classList.remove('is-open'); });
}

// ---------- routing (#dashboard · #t/sermons · #inbox/prayer_requests · #images · #users) ----------
async function route() {
  const [section = 'dashboard', arg] = (location.hash.replace(/^#/, '') || 'dashboard').split('/');
  const content = document.getElementById('admin-content');
  content.innerHTML = '';
  const view = document.createElement('div'); // a fresh container per visit keeps listeners from piling up
  content.appendChild(view);

  const titles = { dashboard: 'Dashboard', images: 'Website images', inbox: 'Inbox', users: 'Users & roles', analytics: 'Analytics', members: 'Members' };
  let title = titles[section] || 'Dashboard';
  let navKey = section;
  if (section === 't' && adminTables[arg]) { title = adminTables[arg].label; navKey = `t/${arg}`; }

  document.querySelectorAll('[data-nav]').forEach((a) => {
    const on = a.dataset.nav === navKey;
    a.classList.toggle('is-active', on);
    if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  document.getElementById('admin-title').textContent = title;
  document.title = `${title} — CGM Admin`;

  try {
    const leadersOnly = (section === 't' && adminTables[arg]?.leadersOnly) || section === 'members';
    if (leadersOnly && !state.canManageMembers) view.innerHTML = '<p class="form-error">Only Super admins and Pastors can manage members and members-only updates.</p>';
    else if (section === 'members') await renderMembers(view);
    else if (section === 't' && adminTables[arg]) await renderCrud(view, arg);
    else if (section === 'inbox') await renderInbox(view, arg);
    else if (section === 'images') await renderImages(view);
    else if (section === 'users') await renderUsers(view);
    else if (section === 'analytics' && CONFIG.features.analytics) await renderAnalytics(view);
    else await renderDashboard(view);
  } catch (error) {
    logError('admin', error);
    view.innerHTML = `<p class="form-error">Something went wrong loading this screen: ${h(error.message)}</p>`;
  }
  content.focus({ preventScroll: true });
}

// ---------- dashboard ----------
async function count(table, filter) {
  let q = supabase.from(table).select('id', { count: 'exact', head: true });
  if (filter) q = filter(q);
  const { count: n, error } = await q;
  if (error) logError(`count:${table}`, error);
  return n ?? 0;
}

async function renderDashboard(view) {
  const now = new Date().toISOString();
  const [sermons, events, ministries, photos, messages, prayers, pledges, subscribers] = await Promise.all([
    count('sermons', (q) => q.eq('published', true)),
    count('events', (q) => q.eq('published', true).gte('event_date', now)),
    count('ministries', (q) => q.eq('published', true)),
    count('gallery', (q) => q.eq('published', true)),
    count('contact_messages', (q) => q.eq('handled', false)),
    count('prayer_requests', (q) => q.eq('status', 'new')),
    count('donations', (q) => q.eq('status', 'pledged')),
    count('newsletter_subscribers'),
  ]);
  const cards = [
    ['t/sermons', 'fa-book-bible', sermons, 'Published sermons'],
    ['t/events', 'fa-calendar-days', events, 'Upcoming events'],
    ['t/ministries', 'fa-hands-praying', ministries, 'Ministries'],
    ['t/gallery', 'fa-images', photos, 'Gallery photos'],
    ['inbox/contact_messages', 'fa-envelope', messages, 'Unhandled messages'],
    ['inbox/prayer_requests', 'fa-hands-praying', prayers, 'New prayer requests'],
    ['inbox/donations', 'fa-hand-holding-heart', pledges, 'Open giving pledges'],
    ['inbox/newsletter_subscribers', 'fa-newspaper', subscribers, 'Newsletter subscribers'],
  ];
  // Member totals: aggregate numbers only, visible to every staff role (names stay with leaders)
  const { data: mc, error: mcError } = await supabase.rpc('member_counts');
  if (mcError) logError('member_counts', mcError);
  const link = (hash) => (state.canManageMembers ? `href="#${hash}"` : '');
  const memberCards = mc ? [
    ['fa-people-group', mc.approved, 'Church members'], ['fa-user-clock', mc.pending, 'Awaiting approval'],
    ['fa-user-check', mc.active_30d, 'Active members (30 days)'], ['fa-bolt', mc.active_7d, 'Active members (7 days)'],
  ].map(([icon, n, label]) => `<${state.canManageMembers ? 'a' : 'div'} class="stat-card" ${link('members')}><i class="fa-solid ${icon}" aria-hidden="true"></i><strong>${Number(n).toLocaleString()}</strong><span>${h(label)}</span></${state.canManageMembers ? 'a' : 'div'}>`).join('') : '';
  view.innerHTML = `
    <div class="stat-grid">${cards.map(([hash, icon, n, label]) =>
      `<a class="stat-card" href="#${hash}"><i class="fa-solid ${icon}" aria-hidden="true"></i><strong>${n.toLocaleString()}</strong><span>${h(label)}</span></a>`).join('')}${memberCards}</div>
    <section class="card help-card"><div class="card-body"><h2 class="h3">Quick guide</h2>
      <ul class="check-list">
        <li><strong>Add content:</strong> open Sermons, Events, Blog, Gallery… and press “Add”. Tick <em>Published</em> to put it on the website; leave it unticked to save a draft.</li>
        <li><strong>Change a picture:</strong> Website images → upload a new banner or photo.</li>
        <li><strong>See responses:</strong> Inbox shows messages, prayer requests, giving pledges, volunteers and registrations — you can export any list to Excel (CSV).</li>
        <li><strong>Members area:</strong> Super admins and Pastors approve new members and post confidential updates under “Members area”. Everyone on staff can see how many members are active.</li>
      </ul></div></section>`;
}

// ---------- users & roles (super admin only; RLS enforces this server-side too) ----------
async function renderUsers(view) {
  if (!state.isSuper) { view.innerHTML = '<p class="form-error">Only a Super admin can manage users.</p>'; return; }
  view.innerHTML = `<p class="muted intro">A new staff member should first create an account on the sign-in page (“Create staff account”). They will then appear here, and you can tick the roles they should have. Roles cover the whole content manager; only Super admins can manage users.</p>
    <div class="table-wrap"><table class="admin-table"><thead><tr><th scope="col">Name</th><th scope="col">Email</th>
    ${ALL_ROLES.map((r) => `<th scope="col">${h(ROLE_LABELS[r])}</th>`).join('')}</tr></thead><tbody>${emptyRow(6, 'Loading…')}</tbody></table></div>`;
  const tbody = view.querySelector('tbody');

  const [profiles, roles] = await Promise.all([
    supabase.from('profiles').select('id,fullname,email,created_at').order('created_at'),
    supabase.from('user_roles').select('user_id,role'),
  ]);
  if (profiles.error || roles.error) {
    logError('users', profiles.error || roles.error);
    tbody.innerHTML = errorRow(6, `Could not load users: ${(profiles.error || roles.error).message}`);
    return;
  }
  const has = new Set((roles.data || []).map((r) => `${r.user_id}:${r.role}`));
  const me = state.session.user.id;
  tbody.innerHTML = (profiles.data || []).length
    ? profiles.data.map((p) => `<tr><td data-label="Name">${h(p.fullname || '—')}${p.id === me ? ' <span class="badge badge-live">You</span>' : ''}</td><td data-label="Email">${h(p.email || '')}</td>
        ${ALL_ROLES.map((r) => {
          const self = p.id === me && r === 'super_admin';
          return `<td data-label="${h(ROLE_LABELS[r])}"><input type="checkbox" data-user="${h(p.id)}" data-role="${r}" aria-label="${h(ROLE_LABELS[r])} for ${h(p.fullname || p.email || 'user')}"${has.has(`${p.id}:${r}`) ? ' checked' : ''}${self ? ' disabled title="You cannot remove your own Super admin role"' : ''}></td>`;
        }).join('')}</tr>`).join('')
    : emptyRow(6, 'No accounts yet.');

  tbody.addEventListener('change', async (e) => {
    const box = e.target.closest('input[data-user]');
    if (!box) return;
    const { user, role } = box.dataset;
    const { error } = box.checked
      ? await supabase.from('user_roles').insert({ user_id: user, role })
      : await supabase.from('user_roles').delete().eq('user_id', user).eq('role', role);
    if (error) {
      logError('roles', error);
      box.checked = !box.checked; // revert the tick so the screen never lies
      return showToast(`Could not change role: ${error.message}`, 'error');
    }
    showToast(box.checked ? 'Role granted.' : 'Role removed.');
  });
}

// ---------- analytics (optional) ----------
async function renderAnalytics(view) {
  const [daily, top] = await Promise.all([supabase.from('page_views_daily').select('*'), supabase.from('page_views_top_pages').select('*')]);
  if (daily.error || top.error) {
    view.innerHTML = '<p class="form-error">Analytics tables are missing. Run <code>sql/optional_analytics.sql</code> in Supabase.</p>';
    return;
  }
  const max = Math.max(1, ...(daily.data || []).map((d) => d.views));
  const total = (daily.data || []).reduce((s, d) => s + d.views, 0);
  view.innerHTML = `<div class="stat-grid"><div class="stat-card"><strong>${total.toLocaleString()}</strong><span>Page views, last 30 days</span></div></div>
    <section class="card"><div class="card-body"><h2 class="h3">Views per day</h2>
      <div class="bars" role="img" aria-label="Bar chart of page views per day">${(daily.data || []).map((d) => `<div title="${h(d.day)}: ${d.views}" style="height:${Math.max(4, (d.views / max) * 100)}%"></div>`).join('') || '<p class="muted">No data yet.</p>'}</div></div></section>
    <div class="table-wrap"><table class="admin-table"><thead><tr><th scope="col">Page</th><th scope="col">Views</th></tr></thead>
    <tbody>${(top.data || []).map((p) => `<tr><td>${h(p.path)}</td><td>${p.views}</td></tr>`).join('') || emptyRow(2, 'No data yet.')}</tbody></table></div>`;
}
