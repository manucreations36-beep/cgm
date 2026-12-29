// =========================================================
// members.js, the Members area (members.html)
//   signed out  → sign in / create account / forgot password
//   pending     → "awaiting approval" (no confidential content is loaded)
//   approved    → confidential updates, profile, privacy controls
// Access is enforced by the database (sql/members.sql); this page only reflects it.
// =========================================================
import { addPasswordToggles } from './password-toggle.js';
import { supabase, logError } from './supabase.js';
import { CONFIG, isConfigured } from './config.js';
import { bindForm, schemas } from './forms.js';
import { escapeHTML as h, formatDate, paragraphs, showToast } from './utilities.js';

const $ = (id) => document.getElementById(id);
const PANELS = ['gate', 'notice', 'portal', 'loading'];
const VIEWS = ['signin', 'signup', 'forgot', 'reset'];
let recovering = false;
let posts = [];
let portalWired = false; // page-level listeners are attached once, not on every refresh

function show(panel) { PANELS.forEach((p) => ($(`member-${p}`).hidden = p !== panel)); }
function view(name) { VIEWS.forEach((v) => ($(`mv-${v}`).hidden = v !== name)); say(''); }
function say(message, type = 'error') {
  const box = $('member-message');
  box.textContent = message;
  box.dataset.type = type;
  box.hidden = !message;
}

// Wraps an auth form: no page reload, button disabled while working, errors shown inline.
function handle(form, work) {
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const button = form.querySelector('button[type="submit"]');
    const label = button.textContent;
    const values = {};
    form.querySelectorAll('input').forEach((el) => { if (el.name) values[el.name] = el.type === 'checkbox' ? el.checked : el.value; });
    say('');
    button.disabled = true;
    button.textContent = 'Please wait…';
    try { await work(values); } catch (error) { say(error?.message || 'Something went wrong. Please try again.'); }
    finally { button.disabled = false; button.textContent = label; }
  });
}

export async function init() {
  addPasswordToggles();
  if (!isConfigured()) {
    $('member-config-warning').hidden = false;
    show('gate');
    return;
  }
  document.querySelectorAll('[data-mview]').forEach((el) => el.addEventListener('click', (e) => { e.preventDefault(); view(el.dataset.mview); }));
  recovering = new URLSearchParams(location.search).get('mode') === 'reset' || location.hash.includes('type=recovery');
  supabase.auth.onAuthStateChange((event) => {
    if (event === 'PASSWORD_RECOVERY') { recovering = true; show('gate'); view('reset'); }
  });
  wireAuthForms();
  document.querySelectorAll('[data-signout]').forEach((b) => b.addEventListener('click', signOut));
  await refresh();
}

function wireAuthForms() {
  handle($('form-m-signin'), async ({ email, password }) => {
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) throw new Error(error.message === 'Invalid login credentials' ? 'Incorrect email or password.' : error.message);
    await refresh();
  });

  // Create account, validated with the same rules as every other form
  bindForm($('form-m-signup'), {
    schema: schemas.memberSignup,
    keepValues: false,
    success: 'Account created.',
    submit: async (v) => {
      const { data, error } = await supabase.auth.signUp({
        email: v.email.trim(),
        password: v.password,
        options: {
          data: { fullname: v.fullname.trim(), phone: (v.phone || '').trim(), member: true, privacy_accepted: true },
          emailRedirectTo: new URL('members.html', location.href).href,
        },
      });
      if (error) { say(error.message); return { error }; }
      if (data.session) { await refresh(); return { ok: true, silent: true }; }
      view('signin');
      say('Account created. Please check your email to confirm it, then sign in. A church leader will then approve your membership before you can see members-only updates.', 'success');
      return { ok: true, silent: true };
    },
  });

  handle($('form-m-forgot'), async ({ email }) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: new URL('members.html?mode=reset', location.href).href });
    if (error) throw error;
    say('If that email has an account, a reset link is on its way.', 'success');
  });

  handle($('form-m-reset'), async ({ password, confirm }) => {
    if (password.length < 8) throw new Error('Password must be at least 8 characters.');
    if (password !== confirm) throw new Error('The two passwords do not match.');
    const { error } = await supabase.auth.updateUser({ password });
    if (error) throw error;
    recovering = false;
    showToast('Password updated.');
    await refresh();
  });
}

async function signOut() {
  await supabase.auth.signOut();
  posts = [];
  await refresh();
}

async function refresh() {
  show('loading');
  const { data } = await supabase.auth.getSession();
  const session = data?.session;
  if (!session || recovering) {
    show('gate');
    view(recovering ? 'reset' : location.hash === '#signup' ? 'signup' : 'signin');
    return;
  }
  const { data: member, error } = await supabase.from('members').select('*').eq('id', session.user.id).maybeSingle();
  if (error) logError('members', error);

  if (!member) return notice('No membership found for this account',
    'You are signed in as ' + session.user.email + ', but this account has not joined the members area yet. If you are a church member, you can request access below, a church leader will approve it.', { join: true });
  if (member.status === 'pending') return notice('Your membership is awaiting approval',
    'Thank you for joining, ' + (member.fullname || 'friend') + '. A church leader will confirm your membership shortly. Members-only updates will appear here as soon as you are approved.');
  if (member.status === 'suspended') return notice('Your membership is on hold',
    'Please contact the church office if you think this is a mistake.');
  await portal(member);
}

function notice(title, text, { join = false } = {}) {
  $('member-notice-title').textContent = title;
  $('member-notice-text').textContent = text;
  $('join-form').hidden = !join;
  show('notice');
  if (join && !$('join-form').dataset.bound) {
    bindForm($('join-form'), { // (bindForm marks the form as bound itself)
      schema: schemas.memberProfile,
      success: 'Request sent. A church leader will review it.',
      submit: async (v) => {
        const { error } = await supabase.rpc('join_as_member', { p_fullname: v.fullname.trim(), p_phone: (v.phone || '').trim() || null });
        if (error) { logError('join_as_member', error); return { error }; }
        await refresh();
        return { ok: true, silent: true };
      },
    });
  }
}

async function portal(member) {
  show('portal');
  $('portal-welcome').textContent = `Welcome, ${member.fullname || 'friend'}`;
  $('profile-name').value = member.fullname || '';
  $('profile-phone').value = member.phone || '';

  // Count today as "active" (one row per member per day; nothing about what they read)
  supabase.rpc('record_member_activity').then(({ error }) => error && logError('record_member_activity', error));

  const { data, error } = await supabase.from('member_posts').select('*').eq('published', true)
    .order('pinned', { ascending: false }).order('created_at', { ascending: false });
  if (error) logError('member_posts', error);
  posts = data || [];

  const categories = [...new Set(posts.map((p) => p.category).filter(Boolean))].sort();
  const select = $('post-category');
  select.innerHTML = '<option value="">All updates</option>' + categories.map((c) => `<option value="${h(c)}">${h(c)}</option>`).join('');
  select.hidden = categories.length < 2;
  select.onchange = drawPosts;
  drawPosts();

  if (!portalWired) {
    portalWired = true;
    bindForm($('profile-form'), {
      schema: schemas.memberProfile,
      keepValues: true,
      success: 'Profile saved.',
      submit: async (v) => {
        const { error: e } = await supabase.from('members').update({ fullname: v.fullname.trim(), phone: (v.phone || '').trim() || null }).eq('id', member.id);
        if (e) { logError('profile', e); return { error: e }; }
        $('portal-welcome').textContent = `Welcome, ${v.fullname.trim()}`;
        return { ok: true };
      },
    });
    $('post-list').addEventListener('click', openAttachment);
    $('delete-account').addEventListener('click', deleteAccount);
  }
}

function drawPosts() {
  const cat = $('post-category').value;
  const list = posts.filter((p) => !cat || p.category === cat);
  $('post-list').innerHTML = list.length
    ? list.map((p) => `<article class="card member-post reveal">
        <div class="card-body">
          <div class="post-tags">${p.pinned ? '<span class="tag tag-pinned"><i class="fa-solid fa-thumbtack" aria-hidden="true"></i> Pinned</span>' : ''}<span class="tag">${h(p.category)}</span></div>
          <h3>${h(p.title)}</h3>
          <p class="card-meta">${formatDate(p.created_at)}</p>
          <div class="post-body">${paragraphs(p.body)}</div>
          ${p.attachment_path ? `<p><button type="button" class="btn btn-outline btn-sm" data-attach="${h(p.attachment_path)}"><i class="fa-solid fa-paperclip" aria-hidden="true"></i> ${h(p.attachment_name || 'Download attachment')}</button></p>` : ''}
        </div></article>`).join('')
    : `<p class="empty-note">${posts.length ? 'No updates in this category.' : 'There are no members-only updates yet. Check back soon.'}</p>`;
}

// Files live in a PRIVATE bucket: ask for a short-lived link (only works for approved members).
async function openAttachment(e) {
  const btn = e.target.closest('[data-attach]');
  if (!btn) return;
  const { data, error } = await supabase.storage.from(CONFIG.MEMBER_BUCKET).createSignedUrl(btn.dataset.attach, 120);
  if (error || !data?.signedUrl) { logError('attachment', error); return showToast('Sorry, that file could not be opened.', 'error'); }
  window.open(data.signedUrl, '_blank', 'noopener');
}

async function deleteAccount() {
  if (!window.confirm('Delete your account? This permanently removes your sign-in, your membership and your activity record. This cannot be undone.')) return;
  const { error } = await supabase.rpc('delete_my_account');
  if (error) { logError('delete_my_account', error); return showToast('Could not delete your account. Please contact the church office.', 'error'); }
  await supabase.auth.signOut();
  posts = [];
  show('gate');
  view('signin');
  say('Your account and membership have been deleted.', 'success');
}
