// =========================================================
// admin-images.js, "Website images": replace banners and photos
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

  const slideResult = await supabase.from('hero_slides').select('id,slot,image_url').order('created_at');
  const slidesError = slideResult.error;
  const slidesHTML = (slot, label) => {
    if (!slot.endsWith('_hero')) return '';
    if (slidesError) return '<p class="hint">To use slides, run sql/hero-slides.sql in Supabase.</p>';
    const rows = (slideResult.data || []).filter((r) => r.slot === slot);
    return `<div class="slide-list">${rows.map((r, i) => `<figure><img src="${h(resolveImageUrl(r.image_url))}" alt="Slide ${i + 1}"><button type="button" class="btn btn-ghost btn-sm" data-slide-remove="${h(r.id)}" aria-label="Remove slide ${i + 1} from ${h(label)}">Remove</button></figure>`).join('')}</div>
      ${rows.length < 6 ? `<label class="btn btn-outline btn-sm file-btn">Add slides (${rows.length}/6)<input type="file" multiple data-slides data-count="${rows.length}" class="visually-hidden" accept="image/jpeg,image/png,image/webp,image/gif" aria-label="Add slides for ${h(label)}"></label>` : '<p class="hint">6 of 6 slides used.</p>'}`;
  };

  root.innerHTML = `  <div class="image-grid">${siteImageSlots.map(({ slot, label }) => {
      const url = resolveImageUrl(bySlot[slot]?.image_url);
      return `<article class="card image-slot" data-slot="${h(slot)}">
        <div class="slot-preview">${url ? `<img src="${h(url)}" alt="${h(label)}">` : '<span class="muted">Using default</span>'}</div>
        <div class="card-body"><h3>${h(label)}</h3>
          <p class="hint slot-status" role="status" aria-live="polite"></p>
          <div class="media-actions">
            <label class="btn btn-outline btn-sm file-btn">${url ? 'Replace' : 'Upload'}<input type="file" class="visually-hidden" accept="image/jpeg,image/png,image/webp,image/gif" aria-label="Upload image for ${h(label)}"></label>
            ${url ? '<button type="button" class="btn btn-ghost btn-sm" data-remove>Remove</button>' : ''}
          </div>${slidesHTML(slot, label)}</div></article>`;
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
    if (input.hasAttribute('data-slides')) {
      const files = [...input.files];
      const room = 6 - Number(input.dataset.count);
      let added = 0;
      try {
        for (const file of files.slice(0, room)) {
          status.textContent = `Uploading ${added + 1} of ${Math.min(files.length, room)}…`;
          const image_url = await uploadFile(file);
          const { error: addError } = await supabase.from('hero_slides').insert({ slot, image_url });
          if (addError) throw addError;
          added += 1;
        }
        showToast(files.length > room ? `Added ${added}. A banner holds 6 slides.` : `Added ${added} slide(s).`);
      } catch (err) {
        showToast(`Added ${added}, then stopped: ${err.message}`, 'error');
      }
      return renderImages(root);
    }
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
    const slide = e.target.closest('[data-slide-remove]');
    if (slide) {
      const { error: slideError } = await supabase.from('hero_slides').delete().eq('id', slide.dataset.slideRemove);
      if (slideError) return showToast(`Could not remove: ${slideError.message}`, 'error');
      return renderImages(root);
    }
    const btn = e.target.closest('[data-remove]');
    if (!btn) return;
    const slot = btn.closest('.image-slot').dataset.slot;
    const { error: delError } = await supabase.from('site_images').delete().eq('slot', slot);
    if (delError) return showToast(`Could not remove: ${delError.message}`, 'error');
    showToast('Back to the default image.');
    renderImages(root);
  });
}
