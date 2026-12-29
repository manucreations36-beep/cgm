// =========================================================
// login.js, staff sign in / sign up / forgot + reset password
// =========================================================
import { addPasswordToggles } from './password-toggle.js';
import { supabase } from './supabase.js';
import { redirect } from './utilities.js';
import { CONFIG, isConfigured } from './config.js';
import { getSession, signIn, signUp, requestPasswordReset, setNewPassword, signInWithGoogle } from './auth.js';

const $ = (id) => document.getElementById(id);
const VIEWS = ['signin', 'signup', 'forgot', 'reset'];

function show(view) {
  VIEWS.forEach((v) => ($(`view-${v}`).hidden = v !== view));
  say('');
  $(`view-${view}`).querySelector('input')?.focus();
}
function say(message, type = 'error') {
  const box = $('auth-message');
  box.textContent = message;
  box.dataset.type = type;
  box.hidden = !message;
}

// Wraps a form: prevents reload, disables the button, shows errors inline.
function handle(form, work) {
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const button = form.querySelector('button[type="submit"]');
    const label = button.textContent;
    button.disabled = true;
    button.textContent = 'Please wait…';
    say('');
    try {
      await work(Object.fromEntries(new FormData(form)));
    } catch (error) {
      say(error?.message || 'Something went wrong. Please try again.');
    } finally {
      button.disabled = false;
      button.textContent = label;
    }
  });
}

export async function init() {
  addPasswordToggles();
  if (!isConfigured()) {
    $('config-warning').hidden = false;
  }
  if (CONFIG.features.googleSignIn) $('google-block').hidden = false;

  document.querySelectorAll('[data-view]').forEach((el) =>
    el.addEventListener('click', (e) => { e.preventDefault(); show(el.dataset.view); }));

  // Password-reset link: Supabase fires PASSWORD_RECOVERY once the link's token is read.
  let recovering = new URLSearchParams(location.search).get('mode') === 'reset' || location.hash.includes('type=recovery');
  supabase.auth.onAuthStateChange((event) => {
    if (event === 'PASSWORD_RECOVERY') { recovering = true; show('reset'); }
  });
  if (recovering) show('reset');

  handle($('form-signin'), async ({ email, password }) => {
    const { error } = await signIn(email.trim(), password);
    if (error) throw new Error(error.message === 'Invalid login credentials' ? 'Incorrect email or password.' : error.message);
    redirect('admin.html');
  });

  handle($('form-signup'), async ({ fullname, email, password }) => {
    if (password.length < 8) throw new Error('Password must be at least 8 characters.');
    const { data, error } = await signUp(email.trim(), password, fullname.trim());
    if (error) throw error;
    if (data.session) return redirect('admin.html');
    show('signin');
    say('Account created. Check your email to confirm it, then sign in. An administrator must then give you access.', 'success');
  });

  handle($('form-forgot'), async ({ email }) => {
    const { error } = await requestPasswordReset(email.trim());
    if (error) throw error;
    say('If that email has an account, a reset link is on its way.', 'success');
  });

  handle($('form-reset'), async ({ password, confirm }) => {
    if (password.length < 8) throw new Error('Password must be at least 8 characters.');
    if (password !== confirm) throw new Error('The two passwords do not match.');
    const { error } = await setNewPassword(password);
    if (error) throw error;
    redirect('admin.html');
  });

  $('google-btn')?.addEventListener('click', async () => {
    const { error } = await signInWithGoogle();
    if (error) say(error.message);
  });

  if (!recovering && (await getSession())) redirect('admin.html');
}
