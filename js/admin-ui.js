// =========================================================
// admin-ui.js — small UI pieces shared by the admin screens
// =========================================================
import { escapeHTML as h, formatDate, formatDateTime } from './utilities.js';

export const get = (row, path) => path.split('.').reduce((o, k) => (o == null ? o : o[k]), row);

/** Renders one table cell according to its column type. */
export function cell(value, type) {
  if (value === null || value === undefined || value === '') return '<span class="muted">—</span>';
  switch (type) {
    case 'date': return h(formatDate(value, { year: 'numeric', month: 'short', day: 'numeric' }));
    case 'datetime': return h(formatDateTime(value));
    case 'status': return value ? '<span class="badge badge-live">Live</span>' : '<span class="badge badge-draft">Draft</span>';
    case 'approved': return value ? '<span class="badge badge-live">Approved</span>' : '<span class="badge badge-draft">Pending</span>';
    case 'bool': return value ? 'Yes' : 'No';
    case 'money': return `KES ${Number(value).toLocaleString('en-KE')}`;
    case 'long': { const t = String(value); return `<span title="${h(t)}">${h(t.length > 110 ? t.slice(0, 110) + '…' : t)}</span>`; }
    default: return h(value);
  }
}

/** Opens a modal dialog. Returns { root, body, close }. */
export function openModal(title, bodyHTML) {
  const root = document.createElement('div');
  root.className = 'modal-overlay';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-labelledby', 'modal-title');
  root.innerHTML = `<div class="modal"><header class="modal-head"><h2 id="modal-title">${h(title)}</h2>
    <button type="button" class="icon-btn modal-x" aria-label="Close dialog"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></header>
    <div class="modal-body">${bodyHTML}</div></div>`;
  document.body.appendChild(root);
  document.body.classList.add('no-scroll');
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  const close = () => {
    document.removeEventListener('keydown', onKey);
    root.remove();
    if (!document.querySelector('.modal-overlay')) document.body.classList.remove('no-scroll');
  };
  root.addEventListener('click', (e) => { if (e.target === root || e.target.closest('.modal-x')) close(); });
  document.addEventListener('keydown', onKey);
  root.querySelector('input, textarea, select, button.btn')?.focus();
  return { root, body: root.querySelector('.modal-body'), close };
}

export function errorRow(colspan, message) {
  return `<tr><td colspan="${colspan}" class="table-message error">${h(message)}</td></tr>`;
}
export function emptyRow(colspan, message) {
  return `<tr><td colspan="${colspan}" class="table-message">${h(message)}</td></tr>`;
}

/** CSV download. Cells starting with = + - @ are neutralised to block spreadsheet formula injection. */
export function downloadCSV(filename, headers, rows) {
  const safe = (v) => {
    let t = v === null || v === undefined ? '' : String(v);
    if (/^[=+\-@\t\r]/.test(t)) t = `'${t}`;
    return `"${t.replace(/"/g, '""')}"`;
  };
  const csv = [headers, ...rows].map((r) => r.map(safe).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return csv;
}
