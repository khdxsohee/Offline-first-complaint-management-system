/* sync.js — Outbox pattern: changes are queued locally, pushed when online,
   then remote data is pulled and merged (last-write-wins by updatedAt).
   With no server URL configured, the app runs in fully-local mode. */
const Sync = (() => {
  let apiBase = '';
  let syncing = false;
  let lastError = false;
  let debounce = null;

  async function init() {
    apiBase = (await DB.getMeta('apiBase')) || '';
    window.addEventListener('online', () => flush());
    window.addEventListener('offline', () => updateBadge());
    setInterval(flush, 60000); // retry every minute
    await updateBadge();
    flush();
  }

  async function setApiBase(url) {
    apiBase = (url || '').trim().replace(/\/+$/, '');
    await DB.setMeta('apiBase', apiBase);
    lastError = false;
    await updateBadge();
  }
  const getApiBase = () => apiBase;

  async function enqueue(op, payload) {
    await DB.enqueue({ op, id: payload.id, payload, at: new Date().toISOString() });
    await updateBadge();
    clearTimeout(debounce);
    debounce = setTimeout(flush, 1500);
  }

  async function flush() {
    if (syncing || !navigator.onLine || !apiBase) { await updateBadge(); return; }
    syncing = true;
    await updateBadge('syncing');
    try {
      // 1) PUSH queued changes in order
      for (const item of await DB.outboxAll()) {
        const res = await fetch(apiBase + '/sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(item),
        });
        if (!res.ok) throw new Error('Server responded ' + res.status);
        await DB.outboxRemove(item.qid);
      }
      // 2) PULL remote complaints and merge (newer updatedAt wins)
      const res = await fetch(apiBase + '/complaints');
      if (res.ok) {
        const remote = await res.json();
        if (Array.isArray(remote)) {
          const merges = [];
          for (const r of remote) {
            if (!r || !r.id) continue;
            const local = await DB.getComplaint(r.id);
            if (!local || (r.updatedAt || '') > (local.updatedAt || '')) merges.push(r);
          }
          if (merges.length) {
            await DB.bulkPut(merges);
            document.dispatchEvent(new CustomEvent('data:changed'));
          }
        }
      }
      lastError = false;
    } catch (err) {
      console.warn('Sync failed, will retry:', err.message);
      lastError = true;
    } finally {
      syncing = false;
      await updateBadge();
    }
  }

  async function updateBadge(transient) {
    const pending = await DB.outboxCount();
    let state, text;
    if (transient === 'syncing')   { state = 'syncing'; text = 'Syncing…'; }
    else if (!navigator.onLine)    { state = 'offline'; text = `Offline · ${pending} queued`; }
    else if (!apiBase)             { state = 'local';   text = pending ? `Local mode · ${pending} queued` : 'Local mode'; }
    else if (lastError)            { state = 'error';   text = 'Sync failed · retrying'; }
    else if (pending)              { state = 'pending'; text = `${pending} pending`; }
    else                           { state = 'ok';      text = 'All synced'; }
    document.dispatchEvent(new CustomEvent('sync:status', { detail: { state, text, pending } }));
  }

  return { init, enqueue, flush, setApiBase, getApiBase, updateBadge };
})();