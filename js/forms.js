// =========================================================
// forms.js — every public form in one place: validation rules
// (mirroring the database limits) + the Supabase insert for each.
// =========================================================
import { supabase, logError } from './supabase.js';
import { showToast, escapeHTML } from './utilities.js';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const clean = (v) => String(v ?? '').trim();
const orNull = (v) => (clean(v) === '' ? null : clean(v));

// ---------- Validation schemas ----------
export const schemas = {
  contact: {
    fullname: { label: 'Full name', required: true, min: 2, max: 120 },
    email: { label: 'Email', required: true, email: true, max: 200 },
    phone: { label: 'Phone', max: 40 },
    subject: { label: 'Subject', required: true, min: 2, max: 160 },
    message: { label: 'Message', required: true, min: 5, max: 3000 },
  },
  prayer: {
    fullname: { label: 'Full name', required: true, min: 2, max: 120 },
    email: { label: 'Email', email: true, max: 200 },
    phone: { label: 'Phone', max: 40 },
    request: { label: 'Prayer request', required: true, min: 5, max: 3000 },
  },
  newsletter: { email: { label: 'Email', required: true, email: true, max: 200 } },
  donation: {
    donor_name: { label: 'Full name', required: true, min: 2, max: 120 },
    email: { label: 'Email', email: true, max: 200 },
    phone: { label: 'Phone', max: 40 },
    amount: { label: 'Amount', required: true, positive: true, maxValue: 100000000 },
    purpose: { label: 'Purpose', required: true, min: 2, max: 80 },
    message: { label: 'Message', max: 1000 },
  },
  volunteer: {
    fullname: { label: 'Full name', required: true, min: 2, max: 120 },
    email: { label: 'Email', required: true, email: true, max: 200 },
    phone: { label: 'Phone', max: 40 },
    area: { label: 'Area of service', required: true, min: 2, max: 80 },
    message: { label: 'Message', max: 1000 },
  },
  memberSignup: {
    fullname: { label: 'Full name', required: true, min: 2, max: 120 },
    email: { label: 'Email', required: true, email: true, max: 200 },
    phone: { label: 'Phone', max: 40 },
    password: { label: 'Password', required: true, min: 8, max: 72 },
    consent: { label: 'I agree to the Privacy Policy', mustCheck: true },
  },
  memberProfile: {
    fullname: { label: 'Full name', required: true, min: 2, max: 120 },
    phone: { label: 'Phone', max: 40 },
  },
  registration: {
    fullname: { label: 'Full name', required: true, min: 2, max: 120 },
    email: { label: 'Email', required: true, email: true, max: 200 },
    phone: { label: 'Phone', max: 40 },
    guests: { label: 'Guests', integer: true, minValue: 0, maxValue: 50 },
    notes: { label: 'Notes', max: 1000 },
  },
};

export function validate(values, schema) {
  const errors = {};
  for (const [key, rule] of Object.entries(schema)) {
    if (rule.mustCheck) {
      if (values[key] !== true) errors[key] = `Please tick “${rule.label}” to continue.`;
      continue;
    }
    const v = clean(values[key]);
    if (!v) {
      if (rule.required) errors[key] = `${rule.label} is required.`;
      continue;
    }
    if (rule.min && v.length < rule.min) errors[key] = `${rule.label} must be at least ${rule.min} characters.`;
    else if (rule.max && v.length > rule.max) errors[key] = `${rule.label} must be ${rule.max} characters or fewer.`;
    else if (rule.email && !EMAIL.test(v)) errors[key] = 'Enter a valid email address.';
    else if (rule.positive && !(Number(v) > 0)) errors[key] = `${rule.label} must be greater than zero.`;
    else if (rule.integer && !Number.isInteger(Number(v))) errors[key] = `${rule.label} must be a whole number.`;
    else if (rule.minValue !== undefined && Number(v) < rule.minValue) errors[key] = `${rule.label} can't be less than ${rule.minValue}.`;
    else if (rule.maxValue !== undefined && Number(v) > rule.maxValue) errors[key] = `${rule.label} is too large.`;
  }
  return errors;
}

// ---------- Generic form binder ----------
function readValues(form) {
  const values = {};
  form.querySelectorAll('input, select, textarea').forEach((el) => {
    if (!el.name) return;
    values[el.name] = el.type === 'checkbox' ? el.checked : el.value;
  });
  return values;
}

function showErrors(form, errors) {
  form.querySelectorAll('.field-error').forEach((n) => n.remove());
  form.querySelectorAll('[aria-invalid]').forEach((n) => n.removeAttribute('aria-invalid'));
  let first = null;
  for (const [name, message] of Object.entries(errors)) {
    const input = form.elements[name];
    if (!input) continue;
    const id = `err-${form.id || 'form'}-${name}`;
    const note = document.createElement('p');
    note.className = 'field-error';
    note.id = id;
    note.textContent = message;
    input.setAttribute('aria-invalid', 'true');
    input.setAttribute('aria-describedby', id);
    (input.closest('.form-field') || input.parentElement).appendChild(note);
    first ||= input;
  }
  first?.focus();
}

/**
 * bindForm(form, { schema, submit, success, onSuccess })
 *   submit(values) must resolve to { ok: true } or { error }.
 */
export function bindForm(form, { schema, submit, success = 'Thank you!', onSuccess, keepValues = false } = {}) {
  if (!form || form.dataset.bound) return;
  form.dataset.bound = '1';
  form.noValidate = true;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const values = readValues(form);
    const errors = validate(values, schema);
    showErrors(form, errors);
    if (Object.keys(errors).length) return;

    const button = form.querySelector('button[type="submit"]');
    const label = button?.textContent;
    if (button) {
      button.disabled = true;
      button.textContent = 'Sending…';
    }
    let result;
    try {
      result = await submit(values);
    } catch (err) {
      result = { error: err };
    }
    if (button) {
      button.disabled = false;
      button.textContent = label;
    }
    if (result?.error) {
      showToast('Sorry, that could not be sent. Please try again.', 'error');
      return;
    }
    if (!result?.silent) showToast(success);
    if (!keepValues) form.reset();
    onSuccess?.(values, form);
  });
}

// ---------- Inserts ----------
async function insert(table, row) {
  const { error } = await supabase.from(table).insert(row);
  if (error) {
    logError(table, error);
    return { error };
  }
  return { ok: true };
}

export const submitContact = (v) =>
  insert('contact_messages', {
    fullname: clean(v.fullname), email: clean(v.email), phone: orNull(v.phone),
    subject: clean(v.subject), message: clean(v.message),
  });

export const submitPrayer = (v) =>
  insert('prayer_requests', {
    fullname: clean(v.fullname), email: orNull(v.email), phone: orNull(v.phone),
    request: clean(v.request), is_private: Boolean(v.is_private),
  });

export async function subscribeNewsletter(v) {
  const result = await insert('newsletter_subscribers', { email: clean(v.email).toLowerCase(), fullname: orNull(v.fullname) });
  // Already subscribed (unique violation) is a success from the visitor's point of view.
  if (result.error?.code === '23505') return { ok: true };
  return result;
}

export const submitDonation = (v, id) =>
  insert('donations', {
    ...(id ? { id } : {}),
    donor_name: clean(v.donor_name), email: orNull(v.email), phone: orNull(v.phone),
    amount: Number(v.amount), currency: 'KES', purpose: clean(v.purpose), message: orNull(v.message),
  });

export const submitVolunteer = (v) =>
  insert('volunteers', {
    fullname: clean(v.fullname), email: clean(v.email), phone: orNull(v.phone),
    area: clean(v.area), message: orNull(v.message),
  });

export const submitRegistration = (v) =>
  insert('event_registrations', {
    event_id: orNull(v.event_id), fullname: clean(v.fullname), email: clean(v.email),
    phone: orNull(v.phone), guests: Number(v.guests || 0), notes: orNull(v.notes),
  });

/** Footer newsletter form(s) — present on every public page. */
export function bindNewsletter() {
  document.querySelectorAll('form[data-newsletter]').forEach((form) =>
    bindForm(form, {
      schema: schemas.newsletter,
      submit: subscribeNewsletter,
      success: "You're subscribed. Watch your inbox!",
    })
  );
}

export { escapeHTML };
