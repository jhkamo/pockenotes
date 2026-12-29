// Note storage (IndexedDB), shared by every part of the extension.
let dbp;
const open = () => (dbp ||= new Promise((res, rej) => {
  const r = indexedDB.open('pockenotes', 1);
  r.onupgradeneeded = () => { r.result.createObjectStore('nodes', { keyPath: 'id' }); r.result.createObjectStore('kv'); };
  r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
}));
async function tx(store, mode, fn) {
  const db = await open();
  return new Promise((res, rej) => {
    const t = db.transaction(store, mode); const req = fn(t.objectStore(store));
    t.oncomplete = () => res(req && req.result); t.onerror = t.onabort = () => rej(t.error);
  });
}
export const all = () => tx('nodes', 'readonly', (s) => s.getAll());
export const get = (id) => tx('nodes', 'readonly', (s) => s.get(id));
export const putRaw = (n) => tx('nodes', 'readwrite', (s) => s.put(n));
export const removeRaw = (id) => tx('nodes', 'readwrite', (s) => s.delete(id));
export const kvGet = (k) => tx('kv', 'readonly', (s) => s.get(k));
export const kvSet = (k, v) => tx('kv', 'readwrite', (s) => s.put(v, k));

const chan = new BroadcastChannel('pockenotes');
export const announce = (msg = {}) => chan.postMessage(msg);
export const onChange = (fn) => chan.addEventListener('message', (e) => fn(e.data));

export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export function hash(str) {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < str.length; i++) { const c = str.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}

/** Update only some fields; re-reads first so that edits made in another window are not overwritten. */
export async function patch(id, fields) {
  const db = await open();
  const out = await new Promise((res, rej) => {
    const t = db.transaction('nodes', 'readwrite'), s = t.objectStore('nodes'); let n;
    const g = s.get(id);
    g.onsuccess = () => { n = g.result; if (n) { Object.assign(n, fields); s.put(n); } };
    t.oncomplete = () => res(n); t.onerror = () => rej(t.error);
  });
  return out;
}

export function titleFrom(md, question = '', fallback = 'New note') {
  const q = question.split('\n').map((s) => s.trim()).filter(Boolean)[0];
  const h = /^#{1,3}\s+(.+)$/m.exec(md);
  let t = q && q.length >= 6 ? q : h ? h[1] : q || md.split('\n').find((l) => l.trim() && !/^(```|\$\$|\||---)/.test(l)) || fallback;
  t = t.replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/^[#>\-*\s\d.]+(?=\S)/, (m) => (/^\d/.test(m) ? m : '')).replace(/[*`$\\]/g, '').replace(/\s+/g, ' ').trim();
  return (t.length > 60 ? t.slice(0, 58).trimEnd() + '…' : t) || fallback;
}

export async function addDoc({ md, title, question = '', source = '', url = '', folder = null, untitled = false }) {
  const key = source ? hash(source + '\n' + md) : '';
  const nodes = await all();
  if (key) {
    const same = nodes.find((n) => n.type === 'doc' && !n.trashed && n.key === key);
    if (same) return { doc: same, existed: true };
  }
  if (folder && !nodes.some((n) => n.id === folder && n.type === 'folder' && !n.trashed)) folder = null;
  const now = Date.now();
  const doc = { id: newId(), type: 'doc', parent: folder, title: title || titleFrom(md, question), md, meta: { source, url, question }, key, untitled, created: now, updated: now };
  await putRaw(doc); announce({ type: 'added', id: doc.id });
  return { doc, existed: false };
}
export async function addFolder(name, parent = null) {
  const f = { id: newId(), type: 'folder', parent, title: name, created: Date.now() };
  await putRaw(f); announce({ type: 'changed' }); return f;
}
export function folderPath(nodes, id) {
  const by = new Map(nodes.map((n) => [n.id, n])); const out = [];
  for (let n = by.get(id), i = 0; n && i < 50; n = by.get(n.parent), i++) out.unshift(n.title);
  return out;
}
export function folderOptions(nodes, locale = 'en') {
  return nodes.filter((n) => n.type === 'folder' && !n.trashed).map((f) => ({ id: f.id, path: folderPath(nodes, f.id).join(' / ') })).sort((a, b) => a.path.localeCompare(b.path, locale));
}
