/* app.js — UI rendering and application logic */
(() => {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const STATUSES = ['Open', 'In Progress', 'Resolved', 'Closed'];
  const PRIORITY_RANK = { Critical: 0, High: 1, Medium: 2, Low: 3 };
  let complaints = [];

  /* ---------- helpers ---------- */
  const esc = (s = '') => String(s).replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => (crypto.randomUUID ? crypto.randomUUID()
    : 'c-' + Date.now() + '-' + Math.random().toString(16).slice(2));
  const now = () => new Date().toISOString();
  const slug = (s) => s.toLowerCase().replace(/\s+/g, '-');
  const fmtDate = (iso) => {
    try { return new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }); }
    catch { return iso; }
  };

  function toast(msg, type = 'info') {
    const el = document.createElement('div');
    el.className = 'toast ' + type;
    el.textContent = msg;
    $('#toasts').appendChild(el);
    requestAnimationFrame(() => el.classList.add('show'));
    setTimeout(() => { el.classList.remove('show'); setTimeout(() => el.remove(), 300); }, 3200);
  }

  /* ---------- data ---------- */
  async function load() { complaints = await DB.allComplaints(); render(); }

  async function seedIfEmpty() {
    if (await DB.countComplaints() > 0) return;
    try {
      const res = await fetch('complaints.json');
      if (!res.ok) return;
      const seed = await res.json();
      if (Array.isArray(seed) && seed.length) await DB.bulkPut(seed);
    } catch (e) { console.warn('Seed skipped:', e); }
  }

  /* ---------- rendering ---------- */
  function filtered() {
    const q = $('#searchInput').value.trim().toLowerCase();
    const st = $('#statusFilter').value, cat = $('#categoryFilter').value, pr = $('#priorityFilter').value;
    const list = complaints.filter(c =>
      (!st || c.status === st) && (!cat || c.category === cat) && (!pr || c.priority === pr) &&
      (!q || [c.title, c.description, c.submittedBy, c.location, c.id].join(' ').toLowerCase().includes(q)));
    const sorters = {
      newest:   (a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''),
      oldest:   (a, b) => (a.createdAt || '').localeCompare(b.createdAt || ''),
      priority: (a, b) => (PRIORITY_RANK[a.priority] ?? 9) - (PRIORITY_RANK[b.priority] ?? 9),
      status:   (a, b) => STATUSES.indexOf(a.status) - STATUSES.indexOf(b.status),
    };
    return list.sort(sorters[$('#sortBy').value] || sorters.newest);
  }

  function render() {
    const count = (s) => complaints.filter(c => c.status === s).length;
    $('#statTotal').textContent = complaints.length;
    $('#statOpen').textContent = count('Open');
    $('#statProgress').textContent = count('In Progress');
    $('#statResolved').textContent = count('Resolved');
    const list = filtered();
    $('#emptyState').classList.toggle('hidden', list.length > 0);
    $('#list').innerHTML = list.map(cardHTML).join('');
  }

  function cardHTML(c) {
    return `
    <article class="card" data-id="${esc(c.id)}">
      <div class="card-top">
        <span class="badge status-${slug(c.status)}">${esc(c.status)}</span>
        <span class="badge prio-${slug(c.priority)}">${esc(c.priority)}</span>
        <span class="badge cat">${esc(c.category)}</span>
      </div>
      <h3>${esc(c.title)}</h3>
      <p class="desc">${esc(c.description)}</p>
      <div class="meta">
        <span>👤 ${esc(c.submittedBy || 'Unknown')}</span>
        ${c.location ? `<span>📍 ${esc(c.location)}</span>` : ''}
        <span>🕒 ${fmtDate(c.createdAt)}</span>
      </div>
      <div class="card-actions">
        <button class="btn small" data-action="edit">Edit / Update</button>
        <button class="btn small danger" data-action="delete">Delete</button>
      </div>
    </article>`;
  }

  /* ---------- modals ---------- */
  const openModal = (sel) => $(sel).classList.remove('hidden');
  const closeAll = () => document.querySelectorAll('.modal-backdrop').forEach(m => m.classList.add('hidden'));

  function openForm(c) {
    $('#complaintForm').reset();
    $('#cId').value = c ? c.id : '';
    $('#modalTitle').textContent = c ? 'Edit Complaint' : 'New Complaint';
    $('#saveBtn').textContent = c ? 'Save Changes' : 'Register Complaint';
    $('#statusField').classList.toggle('hidden', !c);
    $('#historyBox').classList.toggle('hidden', !c);
    if (c) {
      $('#cTitle').value = c.title;       $('#cBy').value = c.submittedBy || '';
      $('#cLocation').value = c.location || ''; $('#cCategory').value = c.category;
      $('#cPriority').value = c.priority; $('#cStatus').value = c.status;
      $('#cDesc').value = c.description;
      const h = (c.history || []).slice().reverse();
      $('#historyList').innerHTML = h.map(x =>
        `<li><span>${fmtDate(x.at)}</span> — ${esc(x.text)}</li>`).join('') || '<li>No history yet</li>';
    }
    openModal('#complaintModal');
    $('#cTitle').focus();
  }

  /* ---------- mutations ---------- */
  $('#complaintForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = $('#cId').value;
    const existing = id ? complaints.find(c => c.id === id) : null;
    const data = {
      id: id || uid(),
      title: $('#cTitle').value.trim(),
      submittedBy: $('#cBy').value.trim(),
      location: $('#cLocation').value.trim(),
      category: $('#cCategory').value,
      priority: $('#cPriority').value,
      status: existing ? $('#cStatus').value : 'Open',
      description: $('#cDesc').value.trim(),
      createdAt: existing ? existing.createdAt : now(),
      updatedAt: now(),
      history: existing ? [...(existing.history || [])] : [],
    };
    if (!data.title || !data.description || !data.submittedBy) {
      toast('Please fill all required fields', 'error'); return;
    }
    if (!existing) data.history.push({ at: data.createdAt, text: 'Complaint registered' });
    else if (existing.status !== data.status)
      data.history.push({ at: data.updatedAt, text: `Status: ${existing.status} → ${data.status}` });
    else data.history.push({ at: data.updatedAt, text: 'Details updated' });

    await DB.putComplaint(data);
    await Sync.enqueue('upsert', data);
    closeAll();
    await load();
    toast(existing ? 'Complaint updated' : 'Complaint registered', 'success');
  });

  async function removeComplaint(id) {
    const c = complaints.find(x => x.id === id);
    if (!c || !confirm(`Delete "${c.title}"? This cannot be undone.`)) return;
    await DB.deleteComplaint(id);
    await Sync.enqueue('delete', { id });
    await load();
    toast('Complaint deleted', 'success');
  }

  /* ---------- export / import ---------- */
  $('#exportBtn').addEventListener('click', async () => {
    const blob = new Blob([JSON.stringify(await DB.allComplaints(), null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'complaints-backup-' + now().slice(0, 10) + '.json';
    a.click();
    URL.revokeObjectURL(a.href);
    toast('Backup exported', 'success');
  });

  $('#importBtn').addEventListener('click', () => $('#importFile').click());
  $('#importFile').addEventListener('change', async (e) => {
    const file = e.target.files[0]; e.target.value = '';
    if (!file) return;
    try {
      const arr = JSON.parse(await file.text());
      if (!Array.isArray(arr)) throw new Error('Expected a JSON array of complaints');
      let n = 0;
      for (const c of arr) {
        if (!c || !c.id || !c.title) continue;
        const local = await DB.getComplaint(c.id);
        if (!local || (c.updatedAt || '') >= (local.updatedAt || '')) {
          await DB.putComplaint(c); await Sync.enqueue('upsert', c); n++;
        }
      }
      await load();
      toast(`Imported / updated ${n} complaint(s)`, 'success');
    } catch (err) { toast('Import failed: ' + err.message, 'error'); }
  });

  /* ---------- settings ---------- */
  $('#settingsBtn').addEventListener('click', async () => {
    $('#apiBaseInput').value = Sync.getApiBase();
    const p = await DB.outboxCount();
    $('#pendingInfo').textContent = p ? `${p} change(s) waiting to sync.` : 'No pending changes.';
    openModal('#settingsModal');
  });
  $('#saveSettingsBtn').addEventListener('click', async () => {
    await Sync.setApiBase($('#apiBaseInput').value);
    toast('Settings saved', 'success');
    Sync.flush();
  });
  $('#syncNowBtn').addEventListener('click', () => Sync.flush());

  /* ---------- status badges ---------- */
  function netBadge() {
    const on = navigator.onLine, el = $('#netBadge');
    el.textContent = on ? 'Online' : 'Offline';
    el.className = 'badge net ' + (on ? 'online' : 'offline');
  }
  window.addEventListener('online', () => { netBadge(); toast('Back online', 'success'); });
  window.addEventListener('offline', () => { netBadge(); toast('You are offline — changes are saved on this device', 'info'); });
  document.addEventListener('sync:status', (e) => {
    const el = $('#syncBadge');
    el.textContent = e.detail.text;
    el.className = 'badge sync ' + e.detail.state;
  });
  document.addEventListener('data:changed', load);

  /* ---------- wiring ---------- */
  $('#newBtn').addEventListener('click', () => openForm());
  $('#list').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const id = e.target.closest('.card').dataset.id;
    if (btn.dataset.action === 'edit') openForm(complaints.find(c => c.id === id));
    else removeComplaint(id);
  });
  ['searchInput', 'statusFilter', 'categoryFilter', 'priorityFilter', 'sortBy']
    .forEach(id => $('#' + id).addEventListener('input', render));
  document.querySelectorAll('.modal-backdrop').forEach(m =>
    m.addEventListener('click', (e) => { if (e.target === m || e.target.closest('[data-close]')) closeAll(); }));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeAll(); });

  /* ---------- service worker ---------- */
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () =>
      navigator.serviceWorker.register('service-worker.js').catch(console.warn));
  }

  /* ---------- init ---------- */
  (async () => {
    await DB.open();
    await seedIfEmpty();
    await load();
    netBadge();
    await Sync.init();
  })();
})();