// Local files for "local" slides (for example a confidential slide): the presenter picks a file on the laptop,
// the browser keeps it in IndexedDB on that laptop only, and the presenter screen shows it. Nothing is uploaded:
// not to GitHub, not to Supabase, not to the phones. Other windows on the same laptop (the presenter view) hear
// about changes through a BroadcastChannel.
//   PulseLocal.get(id) → { name, type, size, blob, at } or null      PulseLocal.put(id, file)
//   PulseLocal.set(id, value) keeps a small value (typed text) → get(id) gives { value, at }
//   PulseLocal.remove(id)                                            PulseLocal.onChange(fn(id))
(function (root) {
  const DB = 'pulse-local', STORE = 'files';
  const mem = new Map();   // fallback when IndexedDB is not available (a private window, for example)
  let dbp = null;
  function open() {
    if (dbp) return dbp;
    dbp = new Promise(res => {
      try {
        const r = indexedDB.open(DB, 1);
        r.onupgradeneeded = () => r.result.createObjectStore(STORE);
        r.onsuccess = () => res(r.result);
        r.onerror = () => res(null);
        r.onblocked = () => res(null);
      } catch (e) { res(null); }
    });
    return dbp;
  }
  function run(mode, fn) {
    return open().then(db => db && new Promise(res => {
      try {
        const t = db.transaction(STORE, mode), req = fn(t.objectStore(STORE));
        t.oncomplete = () => res(req ? req.result : undefined);
        t.onerror = t.onabort = () => res(null);
      } catch (e) { res(null); }
    }));
  }
  let bc = null;
  try { bc = new BroadcastChannel('pulse-local'); } catch (e) {}
  const subs = [];
  const tell = id => { subs.forEach(f => { try { f(id); } catch (e) {} }); if (bc) bc.postMessage({ id }); };
  if (bc) bc.onmessage = e => subs.forEach(f => { try { f(e.data && e.data.id); } catch (err) {} });
  root.PulseLocal = {
    async get(id) { const v = await run('readonly', st => st.get(id)); return v || mem.get(id) || null; },
    async put(id, file) {
      const v = { name: file.name, type: file.type, size: file.size, blob: file, at: Date.now() };
      mem.set(id, v);
      await run('readwrite', st => st.put(v, id));
      tell(id);
      return v;
    },
    async set(id, value) {
      const v = { value, at: Date.now() };
      mem.set(id, v);
      await run('readwrite', st => st.put(v, id));
      tell(id);
      return v;
    },
    async remove(id) { mem.delete(id); await run('readwrite', st => st.delete(id)); tell(id); },
    onChange(fn) { subs.push(fn); },
  };
})(typeof self !== 'undefined' ? self : this);
