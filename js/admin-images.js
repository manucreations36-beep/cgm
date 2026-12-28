// =========================================================
// admin-images.js — "Website images": replace banners and photos
// across the site without touching any code.
// =========================================================
import { supabase, logError, uploadFile, resolveImageUrl } from './supabase.js';
import { siteImageSlots } from './admin-schema.js';
import { escapeHTML as h, showToast } from './utilities.js';

export async function renderImages(root) {
  root.innerHTML = '<p class="muted">Loading…</p>';
  const { data, error } = await supabase.from('site_images').select('slot,image_url,alt_text');
  if (error) { logError('site_images', error); root.innerHTML = `<p class="form-error">Could not load images: ${h(error.message)}</p>`; return; }
  const bySlot = Object.fromEntries((data || []).map((r) => [r.slot, r]));

  root.innerHTML = `<p class="muted intro">Upload a photo for any spot on the website. Wide, landscape photos (at least 1600px) work best for banners. JPG, PNG or WebP, up to 5&nbsp;MB. “Remove” puts back the built-in default.</p>
    <div class="image-grid">${siteImageSlots.map(({ slot, label }) => {
      const url = resolveImageUrl(bySlot[slot]?.image_url);
      return `<article class="card image-slot" data-slot="${h(slot)}">
        <div class="slot-preview">${url ? `<img src="${h(url)}" alt="${h(label)}">` : '<span class="muted">Using default</span>'}</div>
        <div class="card-body"><h3>${h(label)}</h3>
          <p class="hint slot-status" role="status" aria-live="polite"></p>
          <div class="media-actions">
            <label class="btn btn-outline btn-sm file-btn">${url ? 'Replace' : 'Upload'}<input type="file" class="visually-hidden" accept="image/jpeg,image/png,image/webp,image/gif" aria-label="Upload image for ${h(label)}"></label>
            ${url ? '<button type="button" class="btn btn-ghost btn-sm" data-remove>Remove</button>' : ''}
          </div></div></article>`;
    }).join('')}</div>`;

  if (root.dataset.wired) return; // listeners are attached once; later redraws reuse them
  root.dataset.wired = '1';
  root.addEventListener('change', async (e) => {
    const input = e.target.closest('input[type="file"]');
    const card = e.target.closest('.image-slot');
    if (!input || !card || !input.files[0]) return;
    const slot = card.dataset.slot;
    const label = siteImageSlots.find((s) => s.slot === slot).label;
    const status = card.querySelector('.slot-status');
    status.textContent = 'Uploading…';
    try {
      const imageUrl = await uploadFile(input.files[0]);
      const { error: saveError } = await supabase.from('site_images')
        .upsert({ slot, image_url: imageUrl, alt_text: label, updated_at: new Date().toISOString() }, { onConflict: 'slot' });
      if (saveError) throw saveError;
      showToast(`${label} updated.`);
      renderImages(root);
    } catch (err) {
      status.textContent = err.message;
      status.classList.add('error');
    }
  });
  root.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-remove]');
    if (!btn) return;
    const slot = btn.closest('.image-slot').dataset.slot;
    const { error: delError } = await supabase.from('site_images').delete().eq('slot', slot);
    if (delError) return showToast(`Could not remove: ${delError.message}`, 'error');
    showToast('Back to the default image.');
    renderImages(root);
  });
}
