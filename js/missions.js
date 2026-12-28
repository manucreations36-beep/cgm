// =========================================================
// missions.js — missions page: volunteer sign-up form
// =========================================================
import { loadSiteImages } from './siteImages.js';
import { volunteerAreas } from './site.js';
import { bindForm, schemas, submitVolunteer } from './forms.js';
import { escapeHTML as h } from './utilities.js';

export async function init() {
  loadSiteImages();
  const select = document.getElementById('vol-area');
  select.innerHTML = volunteerAreas.map((a) => `<option>${h(a)}</option>`).join('');
  bindForm(document.getElementById('volunteer-form'), {
    schema: schemas.volunteer,
    submit: submitVolunteer,
    success: 'Thank you! A ministry leader will be in touch.',
  });
}
