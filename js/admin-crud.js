// =========================================================
// admin-crud.js — list / add / edit / delete for every content type
// described in admin-schema.js (sermons, events, ministries, blog, …)
// =========================================================
import { supabase, logError, uploadFile, resolveImageUrl } from './supabase.js';
import { CONFIG } from './config.js';
import { adminTables } from './admin-schema.js';
import { cell, openModal, errorRow, emptyRow } from './admin-ui.js';
import { escapeHTML as h, showToast, slugify } from './utilities.js';

const toLocalInput = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};

export async function renderCrud(root, name) {
  const cfg = adminTables[name];
  const cols = cfg.columns.length + 1;
  root.innerHTML = `
    <div class="admin-toolbar">
      <label class="visually-hidden" for="crud-search">Search ${h(cfg.label)}</label>
      <input type="search" id="crud-search" placeholder="Search ${h(cfg.label.toLowerCase())}…">
      <button type="button" class="btn btn-primary btn-sm" id="crud-add"><i class="fa-solid fa-plus" aria-hidden="true"></i> Add ${h(cfg.singular)}</button>
    </div>
    <div class="table-wrap"><table class="admin-table">
      <thead><tr>${cfg.columns.map(([, label]) => `<th scope="col">${h(label)}</th>`).join('')}<th scope="col" class="actions-col">Actions</th></tr></thead>
      <tbody id="crud-rows">${emptyRow(cols, 'Loading…')}</tbody>
    </table></div>`;

  const tbody = root.querySelector('#crud-rows');
  let rows = [];
  const flag = cfg.fields.find((f) => f.key === 'published' || f.key === 'approved')?.key;

  const draw = () => {
    const q = root.querySelector('#crud-search').value.toLowerCase().trim();
    const shown = q ? rows.filter((r) => JSON.stringify(Object.values(r)).toLowerCase().includes(q)) : rows;
    tbody.innerHTML = shown.length
      ? shown.map((r) => `<tr>
          ${cfg.columns.map(([key, label, type]) => `<td data-label="${h(label)}">${cell(r[key], type)}</td>`).join('')}
          <td class="row-actions">
            ${flag ? `<button type="button" class="btn btn-ghost btn-sm" data-toggle="${h(r.id)}">${r[flag] ? 'Unpublish' : flag === 'approved' ? 'Approve' : 'Publish'}</button>` : ''}
            <button type="button" class="btn btn-outline btn-sm" data-edit="${h(r.id)}">Edit</button>
            <button type="button" class="btn btn-danger btn-sm" data-delete="${h(r.id)}" aria-label="Delete ${h(r[cfg.titleKey] || cfg.singular)}">Delete</button>
          </td></tr>`).join('')
      : emptyRow(cols, rows.length ? 'Nothing matches your search.' : `No ${cfg.label.toLowerCase()} yet. Click “Add ${cfg.singular}” to create the first one.`);
  };

  const load = async () => {
    const [col, asc] = cfg.order;
    const { data, error } = await supabase.from(name).select('*').order(col, { ascending: asc }).limit(500);
    if (error) { logError(name, error); tbody.innerHTML = errorRow(cols, `Could not load: ${error.message}`); return; }
    rows = data || [];
    draw();
  };

  root.querySelector('#crud-search').addEventListener('input', draw);
  root.querySelector('#crud-add').addEventListener('click', () => openForm(cfg, name, null, load));
  tbody.addEventListener('click', async (e) => {
    const edit = e.target.closest('[data-edit]');
    const del = e.target.closest('[data-delete]');
    const tog = e.target.closest('[data-toggle]');
    if (edit) return openForm(cfg, name, rows.find((r) => r.id === edit.dataset.edit), load);
    if (del) {
      const row = rows.find((r) => r.id === del.dataset.delete);
      if (!window.confirm(`Delete “${row?.[cfg.titleKey] ?? cfg.singular}”? This cannot be undone.`)) return;
      const { error } = await supabase.from(name).delete().eq('id', del.dataset.delete);
      if (error) { logError(name, error); return showToast(`Could not delete: ${error.message}`, 'error'); }
      showToast('Deleted.');
      return load();
    }
    if (tog) {
      const row = rows.find((r) => r.id === tog.dataset.toggle);
      const { error } = await supabase.from(name).update({ [flag]: !row[flag] }).eq('id', row.id);
      if (error) { logError(name, error); return showToast(`Could not update: ${error.message}`, 'error'); }
      showToast(!row[flag] ? 'Now live on the website.' : 'Hidden from the website.');
      return load();
    }
  });
  await load();
}

// ---------------------------------------------------------
function fieldHTML(f, value, isNew) {
  const id = `f-${f.key}`;
  const label = `<label for="${id}">${h(f.label)}${f.required ? ' <span class="req" aria-hidden="true">*</span>' : ''}</label>`;
  const ph = f.placeholder ? ` placeholder="${h(f.placeholder)}"` : '';
  const req = f.required ? ' required aria-required="true"' : '';
  switch (f.type) {
    case 'textarea':
      return `<div class="form-field">${label}<textarea id="${id}" name="${f.key}" rows="${f.rows || 4}"${ph}${req}>${h(value ?? '')}</textarea></div>`;
    case 'list':
      return `<div class="form-field">${label}<textarea id="${id}" name="${f.key}" rows="5">${h((value || []).join('\n'))}</textarea></div>`;
    case 'checkbox':
      return `<div class="form-field checkbox-field"><label><input type="checkbox" id="${id}" name="${f.key}"${value ? ' checked' : ''}> ${h(f.label)}</label></div>`;
    case 'datetime':
      return `<div class="form-field">${label}<input type="datetime-local" id="${id}" name="${f.key}" value="${toLocalInput(value)}"${req}></div>`;
    case 'date':
      return `<div class="form-field">${label}<input type="date" id="${id}" name="${f.key}" value="${h((value ?? (isNew && f.required ? new Date().toISOString() : '')).slice(0, 10))}"${req}></div>`;
    case 'number':
      return `<div class="form-field">${label}<input type="number" step="1" id="${id}" name="${f.key}" value="${h(value ?? 0)}"></div>`;
    case 'slug':
      return `<div class="form-field">${label}<input type="text" id="${id}" name="${f.key}" value="${h(value ?? '')}" data-from="${h(f.from)}" autocapitalize="off"${req}><p class="hint">Used in the page address. Letters, numbers and dashes only.</p></div>`;
    case 'image':
    case 'file':
    case 'private': {
      const isImage = f.type === 'image';
      const isPrivate = f.type === 'private';
      const url = isImage ? resolveImageUrl(value) : isPrivate ? '' : value;
      return `<div class="form-field media-field" data-kind="${f.type}"${f.nameField ? ` data-name-field="${h(f.nameField)}"` : ''}>${label}
        <div class="media-preview">${isPrivate ? (value ? '<span><i class="fa-solid fa-lock" aria-hidden="true"></i> Private file attached</span>' : '<span class="muted">Nothing attached</span>') : url ? (isImage ? `<img src="${h(url)}" alt="">` : `<a href="${h(url)}" target="_blank" rel="noopener noreferrer">Current file</a>`) : '<span class="muted">Nothing uploaded yet</span>'}</div>
        <input type="text" id="${id}" name="${f.key}" value="${h(value ?? '')}" ${isPrivate ? 'readonly aria-readonly="true" placeholder="Upload a file below"' : 'placeholder="Paste an address, or upload below"'}${req}>
        <div class="media-actions">
          <label class="btn btn-outline btn-sm file-btn">Upload ${isImage ? 'image' : 'file'}
            <input type="file" class="visually-hidden" accept="${isImage ? 'image/jpeg,image/png,image/webp,image/gif' : '.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.mp3,.m4a,image/*'}"></label>
          <button type="button" class="btn btn-ghost btn-sm" data-clear>Remove</button>
        </div><p class="hint media-status" role="status" aria-live="polite"></p></div>`;
    }
    default:
      return `<div class="form-field">${label}<input type="text" id="${id}" name="${f.key}" value="${h(value ?? '')}"${ph}${req}></div>`;
  }
}

function wireMedia(form) {
  // (form is the <form> element; used to fill the "attachment name" automatically)
  form.querySelectorAll('.media-field').forEach((box) => {
    const input = box.querySelector('input[type="text"]');
    const status = box.querySelector('.media-status');
    const preview = box.querySelector('.media-preview');
    const isImage = box.dataset.kind === 'image';
    const isPrivate = box.dataset.kind === 'private';
    const refresh = () => {
      const url = isImage ? resolveImageUrl(input.value) : input.value;
      if (isPrivate) { preview.innerHTML = input.value ? '<span><i class="fa-solid fa-lock" aria-hidden="true"></i> Private file attached</span>' : '<span class="muted">Nothing attached</span>'; return; }
      preview.innerHTML = url
        ? isImage ? `<img src="${h(url)}" alt="">` : `<a href="${h(url)}" target="_blank" rel="noopener noreferrer">Current file</a>`
        : '<span class="muted">Nothing uploaded yet</span>';
    };
    input.addEventListener('change', refresh);
    box.querySelector('[data-clear]').addEventListener('click', () => { input.value = ''; refresh(); status.textContent = ''; });
    box.querySelector('input[type="file"]').addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      status.textContent = 'Uploading…';
      status.classList.remove('error');
      try {
        input.value = await uploadFile(file, {
          kind: isImage ? 'image' : 'file',
          bucket: isImage ? CONFIG.MEDIA_BUCKET : isPrivate ? CONFIG.MEMBER_BUCKET : CONFIG.DOCS_BUCKET,
          returnPath: isPrivate, // private files have no public URL: we store the path and members get a short-lived link
        });
        const nameInput = box.dataset.nameField && form.elements[box.dataset.nameField];
        if (nameInput && !nameInput.value) nameInput.value = file.name;
        refresh();
        status.textContent = 'Uploaded ✓';
      } catch (err) {
        status.textContent = err.message;
        status.classList.add('error');
      }
      e.target.value = '';
    });
  });
}

function readPayload(cfg, form) {
  const payload = {};
  for (const f of cfg.fields) {
    const el = form.elements[f.key];
    const raw = el.type === 'checkbox' ? el.checked : el.value;
    switch (f.type) {
      case 'checkbox': payload[f.key] = raw; break;
      case 'number': payload[f.key] = raw === '' ? 0 : Number(raw); break;
      case 'list': payload[f.key] = raw.split('\n').map((s) => s.trim()).filter(Boolean); break;
      case 'datetime': payload[f.key] = raw ? new Date(raw).toISOString() : null; break;
      case 'slug': payload[f.key] = slugify(raw); break;
      default: { const v = String(raw).trim(); payload[f.key] = v === '' ? (f.blank ? '' : null) : v; }
    }
  }
  return payload;
}

function openForm(cfg, name, row, onSaved) {
  const isNew = !row;
  const { body, close } = openModal(`${isNew ? 'Add' : 'Edit'} ${cfg.singular}`, `
    <form id="crud-form" novalidate>
      ${cfg.fields.map((f) => fieldHTML(f, row?.[f.key], isNew)).join('')}
      <p class="form-error" id="crud-error" role="alert" hidden></p>
      <div class="modal-actions">
        <button type="button" class="btn btn-outline" data-cancel>Cancel</button>
        <button type="submit" class="btn btn-primary">${isNew ? 'Create' : 'Save changes'}</button>
      </div>
    </form>`);
  const form = body.querySelector('#crud-form');
  const errorBox = form.querySelector('#crud-error');
  const fail = (message) => { errorBox.textContent = message; errorBox.hidden = false; };
  wireMedia(form);
  form.querySelector('[data-cancel]').addEventListener('click', close);

  // Slug follows the title until the user edits it by hand
  const slugInput = form.querySelector('input[data-from]');
  if (slugInput && isNew) {
    const source = form.elements[slugInput.dataset.from];
    source.addEventListener('input', () => { if (!slugInput.dataset.touched) slugInput.value = slugify(source.value); });
    slugInput.addEventListener('input', () => (slugInput.dataset.touched = '1'));
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    errorBox.hidden = true;
    const payload = readPayload(cfg, form);
    const missing = cfg.fields.find((f) => f.required && (payload[f.key] === null || payload[f.key] === ''));
    if (missing) { form.elements[missing.key].focus(); return fail(`${missing.label} is required.`); }

    if (isNew && cfg.stampCreatedBy) payload.created_by = (await supabase.auth.getSession()).data?.session?.user.id ?? null;
    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    const query = isNew ? supabase.from(name).insert(payload) : supabase.from(name).update(payload).eq('id', row.id);
    const { error } = await query;
    button.disabled = false;
    if (error) {
      logError(name, error);
      return fail(error.code === '23505' ? 'That web address (slug) is already used. Please choose a different one.' : `Could not save: ${error.message}`);
    }
    close();
    showToast(isNew ? 'Created.' : 'Saved.');
    onSaved();
  });
}
