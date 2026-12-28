// =========================================================
// contact.js — contact message + prayer request forms
// =========================================================
import { loadSiteImages } from './siteImages.js';
import { bindForm, schemas, submitContact, submitPrayer } from './forms.js';

export async function init() {
  loadSiteImages();
  bindForm(document.getElementById('contact-form'), {
    schema: schemas.contact,
    submit: submitContact,
    success: "Message sent. We'll get back to you soon.",
  });
  bindForm(document.getElementById('prayer-form'), {
    schema: schemas.prayer,
    submit: submitPrayer,
    success: 'Your prayer request has been received. We are praying with you.',
  });
  if (location.hash === '#prayer') document.getElementById('prayer')?.scrollIntoView();
}
