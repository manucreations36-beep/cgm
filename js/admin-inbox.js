// =========================================================
// admin-inbox.js — everything the public sent through the website forms:
// messages, prayer requests, giving pledges, volunteers, registrations, newsletter
// =========================================================
import { supabase, logError } from './supabase.js';
import { inboxTables } from './admin-schema.js';
import { cell, get, errorRow, emptyRow, downloadCSV } from './admin-ui.js';
import { escapeHTML as h, showToast } from './utilities.js';

export async function renderInbox(root, name) {
  const keys = Object.keys(inboxTables);
  name = keys.includes(name) ? name : keys[0];
  const cfg = inboxTables[name];

  root.innerHTML = `
    <nav class="tabs" aria-label="Inbox sections">${keys.map((k) =>
      `<a href="#inbox/${k}" class="${k === name ? 'is-active' : ''}"${k === name ? ' aria-current="page"' : ''}>${h(inboxTables[k].label)}<span class="count" data-count="${k}" hidden></span></a>`).join('')}</nav>
    <div class="admin-toolbar"><p class="muted" id="inbox-total"></p>
      <button type="button" class="btn btn-outline btn-sm" id="inbox-csv"><i class="fa-solid fa-file-csv" aria-hidden="true"></i> Export CSV</button></div>
    <div class="table-wrap"><table class="admin-table"><thead><tr>
      ${cfg.columns.map(([, label]) => `<th scope="col">${h(label)}</th>`).join('')}
      ${cfg.toggle || cfg.status ? `<th scope="col">${h(cfg.toggle?.label || 'Status')}</th>` : ''}<th scope="col" class="actions-col">Actions</th>
    </tr></thead><tbody id="inbox-rows">${emptyRow(9, 'Loading…')}</tbody></table></div>`;

  const tbody = root.querySelector('#inbox-rows');
  const colspan = cfg.columns.length + 1 + (cfg.toggle || cfg.status ? 1 : 0);
  let rows = [];

  // unread counters on the tabs
  keys.forEach(async (k) => {
    const t = inboxTables[k];
    if (!t.unread) return;
    const { count } = await supabase.from(k).select('id', { count: 'exact', head: true }).eq(t.unread[0], t.unread[1]);
    const badge = root.querySelector(`[data-count="${k}"]`);
    if (badge && count) { badge.textContent = count; badge.hidden = false; }
  });

  const draw = () => {
    root.querySelector('#inbox-total').textContent = `${rows.length} ${rows.length === 1 ? 'entry' : 'entries'}`;
    tbody.innerHTML = rows.length
      ? rows.map((r) => `<tr>
          ${cfg.columns.map(([key, label, type]) => `<td data-label="${h(label)}">${cell(get(r, key), type)}</td>`).join('')}
          ${cfg.toggle ? `<td data-label="${h(cfg.toggle.label)}"><label class="switch"><input type="checkbox" data-handled="${h(r.id)}"${r[cfg.toggle.key] ? ' checked' : ''} aria-label="${h(cfg.toggle.label)}"></label></td>` : ''}
          ${cfg.status ? `<td data-label="Status"><select data-status="${h(r.id)}" aria-label="Status">${cfg.status.options.map((o) => `<option${r[cfg.status.key] === o ? ' selected' : ''}>${h(o)}</option>`).join('')}</select></td>` : ''}
          <td class="row-actions"><button type="button" class="btn btn-danger btn-sm" data-delete="${h(r.id)}">Delete</button></td></tr>`).join('')
      : emptyRow(colspan, 'Nothing here yet.');
  };

  const { data, error } = await supabase.from(name).select(cfg.select || '*').order('created_at', { ascending: false }).limit(500);
  if (error) { logError(name, error); tbody.innerHTML = errorRow(colspan, `Could not load: ${error.message}`); return; }
  rows = data || [];
  draw();

  const update = async (id, patch) => {
    const { error: e } = await supabase.from(name).update(patch).eq('id', id);
    if (e) { logError(name, e); showToast(`Could not update: ${e.message}`, 'error'); return false; }
    showToast('Updated.');
    return true;
  };
  tbody.addEventListener('change', async (e) => {
    const handled = e.target.closest('[data-handled]');
    const status = e.target.closest('[data-status]');
    if (handled) await update(handled.dataset.handled, { [cfg.toggle.key]: handled.checked });
    if (status) await update(status.dataset.status, { [cfg.status.key]: status.value });
  });
  tbody.addEventListener('click', async (e) => {
    const del = e.target.closest('[data-delete]');
    if (!del || !window.confirm('Delete this entry? This cannot be undone.')) return;
    const { error: err } = await supabase.from(name).delete().eq('id', del.dataset.delete);
    if (err) { logError(name, err); return showToast(`Could not delete: ${err.message}`, 'error'); }
    rows = rows.filter((r) => r.id !== del.dataset.delete);
    showToast('Deleted.');
    draw();
  });
  root.querySelector('#inbox-csv').addEventListener('click', () => {
    if (!rows.length) return showToast('Nothing to export yet.', 'error');
    downloadCSV(`cgm-${name}-${new Date().toISOString().slice(0, 10)}.csv`, cfg.columns.map((c) => c[1]), rows.map((r) => cfg.columns.map(([k]) => get(r, k))));
  });
}
