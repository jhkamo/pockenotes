// Two-way sync between the notes and .md files in a real folder.
// Rule: never destroy content. A conflict keeps both versions; a deletion goes to the trash.
import * as db from './db.js';
import { refs, toFile, fromFile, REF } from './assets.js';
import { t as tr } from './i18n.js';

const DIR = '_files'; // pictures
export const safeName = (t) => (t === DIR ? 'files' : t.replace(/[\\/:*?"<>|#^[\]\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').replace(/^\.+/, '').trim().slice(0, 80).replace(/[. ]+$/, '') || tr('untitled')).normalize('NFC');

// local time at the place where the note was made, so that travelling does not rewrite every file
const stamp = (ms, tz) => new Date(ms + tz * 6e4).toISOString().slice(0, 16);
export function serialize(doc, depth = 0) {
  const m = doc.meta || {}; const L = [];
  if (m.source) {
    L.push(`source: ${m.source}`);
    if (m.url) L.push(`url: ${m.url}`);
    if (m.question) L.push(`question: ${JSON.stringify(m.question)}`);
    const tz = doc.tz ?? db.zone(); if (doc.answered) L.push(`answered: ${stamp(doc.answered, tz)}`);
    L.push(`saved: ${stamp(doc.created, tz)}`, `pockenotes_id: ${doc.id}`);
  }
  if (m.extra) L.push(m.extra);
  return (L.length ? `---\n${L.join('\n')}\n---\n\n` : '') + doc.md.replace(/\s+$/, '').replace(REF, (_, id) => '../'.repeat(depth) + `${DIR}/${id}`) + '\n';
}
export function parse(text) {
  text = text.replace(/^\ufeff/, '').replace(/\r\n/g, '\n').replace(/\]\((?:\.\.\/)*_files\/([a-z0-9]+\.(?:svg|png|jpg|gif|webp))/g, '](pocket:$1');
  const m = /^---\n([\s\S]*?)\n---(?:\n+|$)/.exec(text);
  if (!m) return { md: text.replace(/\s+$/, ''), meta: {}, id: null };
  const meta = {}, extra = []; let id = null, created = null, answered = null;
  for (const l of m[1].split('\n')) {
    const k = /^(source|url|question|answered|saved|pockenotes_id|dapji_id):\s*(.*)$/.exec(l);
    if (!k) { extra.push(l); continue; }
    if (k[1].endsWith('_id')) id = k[2]; else if (k[1] === 'saved') created = Date.parse(k[2]) || null; else if (k[1] === 'answered') answered = Date.parse(k[2]) || null;
    else { let v = k[2]; if (v[0] === '"') { try { v = JSON.parse(v); } catch {} } meta[k[1]] = v; }
  }
  if (extra.length) meta.extra = extra.join('\n');
  return { md: text.slice(m[0].length).replace(/\s+$/, ''), meta, id, created, answered };
}

async function scan(dir, prefix = '', out = { files: new Map(), dirs: new Set() }) {
  for await (const [name, h] of dir.entries()) {
    if (name.startsWith('.') || (!prefix && name === DIR)) continue;
    const p = (prefix + name).normalize('NFC');
    if (h.kind === 'directory') { out.dirs.add(p); await scan(h, p + '/', out); }
    else if (/\.md$/i.test(name)) out.files.set(p, { h, name });
    if (out.files.size > 5000) throw new Error(tr('tooMany'));
  }
  return out;
}
async function dirFor(root, parts) { let d = root; for (const p of parts) d = await d.getDirectoryHandle(p, { create: true }); return d; }
async function writeFile(root, path, text) {
  const parts = path.split('/'); const name = parts.pop();
  const d = await dirFor(root, parts); const h = await d.getFileHandle(name, { create: true });
  const w = await h.createWritable(); await w.write(text); await w.close();
  return (await h.getFile()).lastModified;
}
async function removeFile(root, path) {
  const parts = path.split('/'); const name = parts.pop(); let d = root; const chain = [];
  try { for (const p of parts) { chain.push([d, p]); d = await d.getDirectoryHandle(p); } await d.removeEntry(name); } catch { return; }
}
const read = async (f) => { const file = await f.h.getFile(); return { text: await file.text(), mtime: file.lastModified }; };

export const sync = (root) => navigator.locks.request('pockenotes-disk', () => syncNow(root));

async function syncNow(root) {
  const res = { read: 0, wrote: 0, conflicts: 0, trashed: 0 };
  const nodes = await db.all(); const by = new Map(nodes.map((n) => [n.id, n]));
  const { files, dirs } = await scan(root);
  const docs = nodes.filter((n) => n.type === 'doc');
  const synced = docs.filter((d) => d.disk && !d.trashed);
  // If every synced file is gone (another folder, an unplugged drive), write them again instead of treating it as a deletion.
  if (synced.length && !synced.some((d) => files.has(d.disk.path))) for (const d of synced) d.disk = null;

  const alive = (id) => { for (let n = by.get(id), i = 0; n && i < 50; n = by.get(n.parent), i++) if (n.trashed) return false; return true; };
  const folderAt = new Map([['', null]]);
  const partsOf = (id) => db.folderPath(nodes, id).map(safeName);
  for (const f of nodes) if (f.type === 'folder' && !f.trashed && alive(f.id)) { const p = partsOf(f.id).join('/'); if (!folderAt.has(p)) folderAt.set(p, f.id); }
  const text4 = (d) => serialize(d, partsOf(d.parent).length);
  async function ensureFolder(path) {
    if (folderAt.has(path)) return folderAt.get(path);
    const i = path.lastIndexOf('/'); const parent = await ensureFolder(i < 0 ? '' : path.slice(0, i));
    const f = { id: db.newId(), type: 'folder', parent, title: path.slice(i + 1), created: Date.now() };
    await db.putRaw(f); nodes.push(f); by.set(f.id, f); folderAt.set(path, f.id); return f.id;
  }
  const claimed = new Set(docs.filter((d) => d.disk && !d.trashed && files.has(d.disk.path)).map((d) => d.disk.path));
  const taken = new Set([...files.keys()].map((p) => p.toLowerCase()));

  // notes in the trash: move their files to .trash
  for (const d of docs) if (d.trashed && d.disk) {
    const f = files.get(d.disk.path);
    if (f) { const { text } = await read(f); await writeFile(root, `.trash/${d.id} ${f.name}`, text); await removeFile(root, d.disk.path); files.delete(d.disk.path); taken.delete(d.disk.path.toLowerCase()); }
    await db.patch(d.id, { disk: null });
  }

  // read unclaimed files once, to recognise by id the ones renamed or moved in another app
  const loose = new Map();
  for (const [p, f] of files) if (!claimed.has(p)) { const r = await read(f); loose.set(p, { ...r, ...parse(r.text), hash: db.hash(r.text) }); }

  for (const d of docs) {
    if (d.trashed || !alive(d.id)) continue;
    let disk = d.disk;
    if (disk && !files.has(disk.path)) {
      const hit = [...loose].find(([, r]) => (r.id ? r.id === d.id : r.hash === disk.hash));
      if (hit) { // renamed or moved outside
        const [p, r] = hit; loose.delete(p); claimed.add(p);
        const i = p.lastIndexOf('/'); d.parent = await ensureFolder(i < 0 ? '' : p.slice(0, i)); d.title = p.slice(i + 1).replace(/\.md$/i, '');
        disk = { path: p, mtime: 0, hash: disk.hash };
        await db.patch(d.id, { parent: d.parent, title: d.title, disk });
      } else if (db.hash(text4(d)) === disk.hash) { // deleted outside
        await db.patch(d.id, { trashed: Date.now(), disk: null }); res.trashed++; continue;
      } else disk = null; // deleted outside but edited here: write it again
    }
    if (!disk) { // the same folder connected again: recognise our own files instead of making doubles
      const at = [...partsOf(d.parent), safeName(d.title)].join('/').toLowerCase();
      const hit = [...loose].find(([p, r]) => (r.id ? r.id === d.id : r.md === d.md && p.toLowerCase().replace(/( \d+)?\.md$/, '') === at));
      if (hit) {
        const [p, r] = hit; loose.delete(p); claimed.add(p);
        if (r.md !== d.md) { // changed on one side or both while it was disconnected: keep both
          const copy = { id: db.newId(), type: 'doc', parent: d.parent, title: `${d.title} (${tr('diskCopy')})`, md: r.md, meta: { ...r.meta }, tz: db.zone(), created: Date.now(), updated: Date.now() };
          await db.putRaw(copy); docs.push(copy); by.set(copy.id, copy); res.conflicts++;
        }
        disk = { path: p, mtime: r.mtime, hash: r.hash };
      }
    }
    // bring in edits made outside
    if (disk) {
      const { text, mtime } = await read(files.get(disk.path));
      if (mtime !== disk.mtime) {
        const h = db.hash(text);
        if (h !== disk.hash) {
          const r = parse(text);
          if (db.hash(text4(d)) !== disk.hash) {
            const copy = { id: db.newId(), type: 'doc', parent: d.parent, title: `${d.title} (${tr('diskCopy')})`, md: r.md, meta: { ...r.meta }, created: Date.now(), updated: Date.now() };
            await db.putRaw(copy); docs.push(copy); by.set(copy.id, copy); res.conflicts++;
          } else {
            d.md = r.md; d.meta = { ...d.meta, ...r.meta, extra: r.meta.extra }; d.updated = mtime;
            await db.patch(d.id, { md: d.md, meta: d.meta, updated: d.updated }); res.read++;
          }
        }
        disk = { path: disk.path, mtime, hash: h };
      }
    }
    // write our version to the file
    const text = text4(d), h = db.hash(text);
    const base = [...partsOf(d.parent), safeName(d.title)].join('/');
    let path = disk && (disk.path === base + '.md' || new RegExp('^' + base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ' \\d+\\.md$').test(disk.path)) ? disk.path : null;
    if (!path) { path = base + '.md'; for (let i = 2; taken.has(path.toLowerCase()) && !(disk && path.toLowerCase() === disk.path.toLowerCase()); i++) path = `${base} ${i}.md`; }
    if (!disk || disk.path !== path || disk.hash !== h) {
      if (disk && disk.path !== path && disk.path.toLowerCase() === path.toLowerCase()) { await removeFile(root, disk.path); }
      const mtime = await writeFile(root, path, text); res.wrote++;
      if (disk && disk.path !== path) { if (disk.path.toLowerCase() !== path.toLowerCase()) await removeFile(root, disk.path); taken.delete(disk.path.toLowerCase()); }
      disk = { path, mtime, hash: h }; taken.add(path.toLowerCase());
    }
    if (JSON.stringify(disk) !== JSON.stringify(d.disk)) await db.patch(d.id, { disk });
  }

  // import .md files that are new in the folder
  for (const [p, r] of loose) {
    const i = p.lastIndexOf('/'); const parent = await ensureFolder(i < 0 ? '' : p.slice(0, i));
    const id = r.id && !by.has(r.id) ? r.id : db.newId();
    const doc = { id, type: 'doc', parent, title: p.slice(i + 1).replace(/\.md$/i, ''), md: r.md, meta: r.meta, tz: db.zone(), answered: r.answered || null, created: r.created || r.mtime, updated: r.mtime, disk: { path: p, mtime: r.mtime, hash: r.hash } };
    await db.putRaw(doc); by.set(id, doc); res.read++;
  }
  for (const [p, id] of folderAt) if (p && !dirs.has(p) && alive(id)) await dirFor(root, p.split('/'));
  // pictures: every one that a note uses must exist both here and in _files
  const used = new Set((await db.all()).filter((n) => n.type === 'doc' && !n.trashed).flatMap((n) => refs(n.md)));
  if (used.size) {
    const dir = await root.getDirectoryHandle(DIR, { create: true }), there = new Set(), here = new Set(await db.assetIds());
    for await (const name of dir.keys()) there.add(name);
    for (const id of used) {
      if (here.has(id) && !there.has(id)) await writeFile(root, `${DIR}/${id}`, toFile(await db.getAsset(id)));
      else if (!here.has(id) && there.has(id)) await db.putAsset(await fromFile(id, await (await dir.getFileHandle(id)).getFile()));
    }
  }
  return res;
}
