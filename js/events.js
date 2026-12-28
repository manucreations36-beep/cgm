// =========================================================
// events.js — upcoming + past events, live countdown to the next
// event, and event registration (saved to event_registrations).
// =========================================================
import { supabase, logError } from './supabase.js';
import { loadSiteImages } from './siteImages.js';
import { eventCard, mount } from './render.js';
import { escapeHTML as h, formatDate } from './utilities.js';
import { bindForm, schemas, submitRegistration } from './forms.js';

export async function init() {
  await loadSiteImages();
  const { data, error } = await supabase.from('events').select('*').eq('published', true).order('event_date');
  if (error) logError('events', error);
  const events = data || [];

  const now = Date.now();
  const isUpcoming = (e) => new Date(e.end_date || e.event_date).getTime() >= now;
  const upcoming = events.filter(isUpcoming);
  const past = events.filter((e) => !isUpcoming(e)).reverse();

  mount('[data-mount="upcoming"]', upcoming, (e) => eventCard(e, { register: true }), 'No upcoming events posted yet — please check back soon.');
  const hasPast = mount('[data-mount="past"]', past, (e) => eventCard(e));
  document.querySelector('[data-section="past"]').hidden = !hasPast;

  // Registration + countdown only make sense when something is coming up
  document.querySelector('[data-section="register"]').hidden = !upcoming.length;
  document.querySelector('[data-section="countdown"]').hidden = !upcoming.length;
  if (!upcoming.length) return;

  startCountdown(upcoming[0]);

  const select = document.getElementById('reg-event');
  select.innerHTML = upcoming.map((e) => `<option value="${h(e.id)}">${h(e.title)} — ${formatDate(e.event_date)}</option>`).join('');
  document.addEventListener('click', (e) => {
    const btn = e.target.closest?.('[data-register]');
    if (!btn) return;
    select.value = btn.dataset.register;
    document.getElementById('register').scrollIntoView({ behavior: 'smooth' });
    document.getElementById('reg-name').focus({ preventScroll: true });
  });

  bindForm(document.getElementById('registration-form'), {
    schema: schemas.registration,
    submit: submitRegistration,
    success: "You're registered. We look forward to seeing you!",
  });
}

function startCountdown(event) {
  const target = new Date(event.event_date).getTime();
  document.getElementById('countdown-title').textContent = event.title;
  const set = (id, v) => (document.getElementById(id).textContent = String(v).padStart(2, '0'));
  const tick = () => {
    const diff = target - Date.now();
    if (diff <= 0) {
      document.getElementById('countdown-units').innerHTML = '<p class="countdown-live">This event is happening now — join us!</p>';
      return clearInterval(timer);
    }
    set('cd-days', Math.floor(diff / 86400000));
    set('cd-hours', Math.floor((diff % 86400000) / 3600000));
    set('cd-mins', Math.floor((diff % 3600000) / 60000));
    set('cd-secs', Math.floor((diff % 60000) / 1000));
  };
  const timer = setInterval(tick, 1000);
  tick();
}
