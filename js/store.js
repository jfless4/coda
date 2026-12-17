// Guardar no aparelho: ajustes pequenos no localStorage; biblioteca e cores no IndexedDB.

export const ls = {
  get(k, def = null) {
    try { const v = localStorage.getItem('coda.' + k); return v == null ? def : JSON.parse(v); } catch { return def; }
  },
  set(k, v) {
    try { localStorage.setItem('coda.' + k, JSON.stringify(v)); } catch { /* sem espaço: segue sem guardar */ }
  },
  del(k) { try { localStorage.removeItem('coda.' + k); } catch { /* nada */ } },
};

let dbp = null;
function db() {
  if (!dbp) {
    dbp = new Promise((ok, err) => {
      const r = indexedDB.open('coda', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('kv');
      r.onsuccess = () => ok(r.result);
      r.onerror = () => err(r.error);
    }).catch(() => null);
  }
  return dbp;
}

export async function idbGet(k) {
  const d = await db();
  if (!d) return null;
  return new Promise(ok => {
    try {
      const r = d.transaction('kv').objectStore('kv').get(k);
      r.onsuccess = () => ok(r.result ?? null);
      r.onerror = () => ok(null);
    } catch { ok(null); }
  });
}

export async function idbSet(k, v) {
  const d = await db();
  if (!d) return;
  return new Promise(ok => {
    try {
      const t = d.transaction('kv', 'readwrite');
      t.objectStore('kv').put(v, k);
      t.oncomplete = () => ok();
      t.onerror = () => ok();
    } catch { ok(); }
  });
}

export async function idbDel(k) {
  const d = await db();
  if (!d) return;
  return new Promise(ok => {
    try {
      const t = d.transaction('kv', 'readwrite');
      t.objectStore('kv').delete(k);
      t.oncomplete = () => ok();
      t.onerror = () => ok();
    } catch { ok(); }
  });
}
