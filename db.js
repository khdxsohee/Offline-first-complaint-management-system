/* db.js — IndexedDB data layer. All data lives on-device, so the app works offline. */
const DB = (() => {
  const DB_NAME = 'complaint-desk';
  const DB_VERSION = 1;
  let _db = null;

  function open() {
    if (_db) return Promise.resolve(_db);
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains('complaints')) {
          const s = db.createObjectStore('complaints', { keyPath: 'id' });
          s.createIndex('status', 'status');
          s.createIndex('updatedAt', 'updatedAt');
        }
        if (!db.objectStoreNames.contains('outbox')) {
          db.createObjectStore('outbox', { keyPath: 'qid', autoIncrement: true });
        }
        if (!db.objectStoreNames.contains('meta')) {
          db.createObjectStore('meta', { keyPath: 'key' });
        }
      };
      req.onsuccess = () => { _db = req.result; resolve(_db); };
      req.onerror = () => reject(req.error);
    });
  }

  const wrap = (request) => new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

  async function store(name, mode = 'readonly') {
    const db = await open();
    return db.transaction(name, mode).objectStore(name);
  }

  return {
    open,
    async allComplaints()      { return wrap((await store('complaints')).getAll()); },
    async getComplaint(id)     { return wrap((await store('complaints')).get(id)); },
    async putComplaint(c)      { return wrap((await store('complaints', 'readwrite')).put(c)); },
    async deleteComplaint(id)  { return wrap((await store('complaints', 'readwrite')).delete(id)); },
    async countComplaints()    { return wrap((await store('complaints')).count()); },
    async bulkPut(list) {
      const db = await open();
      return new Promise((resolve, reject) => {
        const tx = db.transaction('complaints', 'readwrite');
        list.forEach(c => tx.objectStore('complaints').put(c));
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    },
    // Outbox: every change is queued here until it reaches the server
    async enqueue(item)        { return wrap((await store('outbox', 'readwrite')).add(item)); },
    async outboxAll()          { return wrap((await store('outbox')).getAll()); },
    async outboxCount()        { return wrap((await store('outbox')).count()); },
    async outboxRemove(qid)    { return wrap((await store('outbox', 'readwrite')).delete(qid)); },
    // Settings
    async getMeta(key)         { const r = await wrap((await store('meta')).get(key)); return r ? r.value : null; },
    async setMeta(key, value)  { return wrap((await store('meta', 'readwrite')).put({ key, value })); },
  };
})();