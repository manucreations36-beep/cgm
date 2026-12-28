// =========================================================
// admin-members.js — leaders (Super admin / Pastor) manage church members:
// approve, suspend, remove, see who is active, export.
// The database enforces this too (sql/members.sql); other roles get no data.
// =========================================================
import { supabase, logError } from './supabase.js';
import { cell, errorRow, emptyRow, downloadCSV } from './admin-ui.js';
import { escapeHTML as h, showToast } from './utilities.js';

const BADGE = { approved: 'badge-live', pending: 'badge-draft', suspended: 'badge-danger' };

export async function renderMembers(view) {
  view.innerHTML = `
    <div class="stat-grid" id="member-stats"></div>
    <section class="card activity-card"><div class="card-body"><h2 class="h3">Active members per day <span class="muted">(last 30 days)</span></h2>
      <div class="bars" id="member-bars" role="img" aria-label="Bar chart of active members per day"></div></div></section>
    <div class="admin-toolbar">
      <label class="visually-hidden" for="member-search">Search members</label>
      <input type="search" id="member-search" placeholder="Search by name, email or phone…">
      <label class="visually-hidden" for="member-status">Filter by status</label>
      <select id="member-status"><option value="">All statuses</option><option value="pending">Awaiting approval</option><option value="approved">Approved</option><option value="suspended">Suspended</option></select>
      <button type="button" class="btn btn-outline btn-sm" id="member-csv"><i class="fa-solid fa-file-csv" aria-hidden="true"></i> Export CSV</button>
    </div>
    <div class="table-wrap"><table class="admin-table"><thead><tr><th scope="col">Name</th><th scope="col">Email</th><th scope="col">Phone</th><th scope="col">Status</th><th scope="col">Joined</th><th scope="col">Last active</th><th scope="col" class="actions-col">Actions</th></tr></thead>
    <tbody id="member-rows">${emptyRow(7, 'Loading…')}</tbody></table></div>`;
  const tbody = view.querySelector('#member-rows');
  let rows = [];

  // totals + chart (aggregate numbers from the database)
  supabase.rpc('member_counts').then(({ data, error }) => {
    if (error || !data) { logError('member_counts', error); return; }
    const card = (n, label) => `<div class="stat-card"><strong>${Number(n).toLocaleString()}</strong><span>${label}</span></div>`;
    view.querySelector('#member-stats').innerHTML = card(data.approved, 'Approved members') + card(data.pending, 'Awaiting approval') + card(data.active_30d, 'Active in the last 30 days') + card(data.active_7d, 'Active in the last 7 days');
    const max = Math.max(1, ...(data.daily || []).map((d) => d.members));
    view.querySelector('#member-bars').innerHTML = (data.daily || []).length
      ? data.daily.map((d) => `<div title="${h(d.day)}: ${d.members} active" style="height:${Math.max(6, (d.members / max) * 100)}%"></div>`).join('')
      : '<p class="muted">No activity yet.</p>';
  });

  const draw = () => {
    const q = view.querySelector('#member-search').value.toLowerCase().trim();
    const st = view.querySelector('#member-status').value;
    const shown = rows.filter((r) => (!st || r.status === st) && (!q || `${r.fullname} ${r.email} ${r.phone}`.toLowerCase().includes(q)));
    tbody.innerHTML = shown.length ? shown.map((r) => `<tr>
        <td data-label="Name">${cell(r.fullname)}</td><td data-label="Email">${cell(r.email)}</td><td data-label="Phone">${cell(r.phone)}</td>
        <td data-label="Status"><span class="badge ${BADGE[r.status] || 'badge-draft'}">${h(r.status)}</span></td>
        <td data-label="Joined">${cell(r.created_at, 'date')}</td><td data-label="Last active">${r.last_seen_at ? cell(r.last_seen_at, 'date') : '<span class="muted">Never</span>'}</td>
        <td class="row-actions">
          ${r.status === 'pending' ? `<button type="button" class="btn btn-primary btn-sm" data-set="approved" data-id="${h(r.id)}">Approve</button>` : ''}
          ${r.status === 'approved' ? `<button type="button" class="btn btn-ghost btn-sm" data-set="suspended" data-id="${h(r.id)}">Suspend</button>` : ''}
          ${r.status === 'suspended' ? `<button type="button" class="btn btn-ghost btn-sm" data-set="approved" data-id="${h(r.id)}">Reinstate</button>` : ''}
          <button type="button" class="btn btn-danger btn-sm" data-remove="${h(r.id)}" aria-label="Remove ${h(r.fullname || r.email)}">Remove</button>
        </td></tr>`).join('') : emptyRow(7, rows.length ? 'No members match.' : 'No members have signed up yet.');
  };

  const { data, error } = await supabase.from('members').select('*').order('created_at', { ascending: false }).limit(1000);
  if (error) { logError('members', error); tbody.innerHTML = errorRow(7, `Could not load members: ${error.message}`); return; }
  rows = data || [];
  draw();

  view.querySelector('#member-search').addEventListener('input', draw);
  view.querySelector('#member-status').addEventListener('change', draw);
  tbody.addEventListener('click', async (e) => {
    const set = e.target.closest('[data-set]');
    const rem = e.target.closest('[data-remove]');
    if (set) {
      const { error: err } = await supabase.from('members').update({ status: set.dataset.set }).eq('id', set.dataset.id);
      if (err) { logError('members', err); return showToast(`Could not update: ${err.message}`, 'error'); }
      const row = rows.find((r) => r.id === set.dataset.id);
      row.status = set.dataset.set;
      if (row.status === 'approved') row.approved_at = new Date().toISOString();
      showToast(row.status === 'approved' ? 'Member approved.' : 'Member suspended.');
      draw();
    }
    if (rem) {
      const row = rows.find((r) => r.id === rem.dataset.remove);
      if (!window.confirm(`Remove ${row?.fullname || 'this member'} from the members area? Their sign-in account is not deleted; they can ask to join again.`)) return;
      const { error: err } = await supabase.from('members').delete().eq('id', rem.dataset.remove);
      if (err) { logError('members', err); return showToast(`Could not remove: ${err.message}`, 'error'); }
      rows = rows.filter((r) => r.id !== rem.dataset.remove);
      showToast('Removed.');
      draw();
    }
  });
  view.querySelector('#member-csv').addEventListener('click', () => {
    if (!rows.length) return showToast('Nothing to export yet.', 'error');
    downloadCSV(`cgm-members-${new Date().toISOString().slice(0, 10)}.csv`, ['Name', 'Email', 'Phone', 'Status', 'Joined', 'Last active'],
      rows.map((r) => [r.fullname, r.email, r.phone, r.status, r.created_at, r.last_seen_at]));
  });
}
