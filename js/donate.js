// =========================================================
// donate.js — Give page.
//
// Default ("pledge") mode: records a pledge in the database; the giver then
// completes the gift by M-Pesa, bank or in person (details on the page).
//
// Online mode (CONFIG.features.onlinePayments = true): after saving the pledge,
// sends the giver to Paystack checkout via the `initiate-payment` Edge Function.
// =========================================================
import { supabase, logError } from './supabase.js';
import { CONFIG } from './config.js';
import { loadSiteImages } from './siteImages.js';
import { givingPurposes } from './site.js';
import { bindForm, schemas, submitDonation } from './forms.js';
import { escapeHTML as h, showToast, redirect } from './utilities.js';

export async function init() {
  loadSiteImages();
  const online = CONFIG.features.onlinePayments;
  const form = document.getElementById('give-form');

  document.getElementById('give-purpose').innerHTML = givingPurposes.map((p) => `<option>${h(p)}</option>`).join('');

  // Quick-pick amounts
  const amount = document.getElementById('give-amount');
  document.querySelectorAll('[data-amount]').forEach((btn) =>
    btn.addEventListener('click', () => {
      amount.value = btn.dataset.amount;
      document.querySelectorAll('[data-amount]').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
    }));

  const schema = { ...schemas.donation };
  if (online) {
    schema.email = { ...schema.email, required: true }; // Paystack needs an email
    form.querySelector('button[type="submit"]').textContent = 'Continue to secure payment';
  }

  bindForm(form, {
    schema,
    success: online ? 'Redirecting to secure checkout…' : 'Thank you! Your pledge has been recorded.',
    submit: async (values) => {
      const id = crypto.randomUUID(); // known up-front so the payment can be linked to this pledge
      const saved = await submitDonation(values, id);
      if (saved.error || !online) return saved;
      try {
        const { data, error } = await supabase.functions.invoke('initiate-payment', {
          body: { donation_id: id },
        });
        if (error || !data?.authorization_url) throw error || new Error('No checkout link returned');
        redirect(data.authorization_url);
      } catch (err) {
        logError('initiate-payment', err);
        showToast('Your pledge is saved. Online checkout is unavailable — please use M-Pesa or bank transfer above.', 'error');
        return { ok: true, silent: true }; // we already told the visitor what happened
      }
      return { ok: true };
    },
    onSuccess: () => document.getElementById('give-thanks').hidden = false,
  });
}
