import * as db from './db.js';
import * as disk from './disk.js';
import { renderBlocks, renderHtml } from './render.js';
import { fromClipboard } from './html2md.js';
import { attachEditor } from './editor.js';
import { extract, refs, toUrl, needs } from './assets.js';
import { t, initLang, getLang, locale, LANGS } from './i18n.js';

const $ = (s) => document.querySelector(s);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const page = $('#page'), tree = $('#tree'), menu = $('#menu'), toastEl = $('#toast');
const inPanel = !new URLSearchParams(location.search).has('wide');
// `nodes` holds every folder and note; `cur` is the note on screen
let nodes = [], cur = null, editing = false, blockEd = null, renaming = null, saveFolder = null;
let openFolders = new Set(JSON.parse(localStorage.getItem('open') || '[]')), trashOpen = false;

// ---------- shared ----------
let toastT;
function toast(text, action, fn) {
  toastEl.replaceChildren(el('span', { textContent: text }));
  if (action) toastEl.append(el('button', { type: 'button', textContent: action, onclick: () => { toastEl.classList.remove('on'); fn(); } }));
  toastEl.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('on'), action ? 7000 : 2800);
}
function showMenu(anchor, items) {
  menu.replaceChildren(...items.filter(Boolean).map(([label, fn, cls]) => el('button', { type: 'button', role: 'menuitem', textContent: label, className: cls || '', onclick: () => { menu.classList.remove('on'); fn(); } })));
  menu.classList.add('on');
  const r = anchor.getBoundingClientRect();
  menu.style.left = Math.max(8, Math.min(r.left, innerWidth - menu.offsetWidth - 8)) + 'px';
  menu.style.top = Math.max(8, Math.min(r.bottom + 4, innerHeight - menu.offsetHeight - 8)) + 'px';
  menu.querySelector('button')?.focus();
}
document.addEventListener('mousedown', (e) => { if (!menu.contains(e.target)) menu.classList.remove('on'); });
document.addEventListener('keydown', (e) => {
  if (menu.classList.contains('on')) {
    const b = [...menu.querySelectorAll('button')], i = b.indexOf(document.activeElement);
    if (e.key === 'Escape') menu.classList.remove('on');
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); b[(i + (e.key === 'ArrowDown' ? 1 : -1) + b.length) % b.length].focus(); }
    return;
  }
  const mod = e.metaKey || e.ctrlKey;
  if (mod && e.key.toLowerCase() === 'e' && cur) { e.preventDefault(); toggleEdit(); }
  if (mod && e.key.toLowerCase() === 'k') { e.preventDefault(); document.body.classList.add('side-open'); $('#q').focus(); $('#q').select(); }
  if (e.key === 'Escape' && document.body.classList.contains('side-open')) document.body.classList.remove('side-open');
});
const node = (id) => nodes.find((n) => n.id === id);
const kids = (parent) => nodes.filter((n) => n.parent === parent && !n.trashed);
const under = (id) => { const out = []; const go = (p) => nodes.filter((n) => n.parent === p).forEach((n) => { out.push(n); if (n.type === 'folder') go(n.id); }); go(id); return out; };

async function load() { nodes = await db.all(); saveFolder = (await chrome.storage.local.get({ folder: null })).folder; if (saveFolder && (!node(saveFolder) || node(saveFolder).trashed)) saveFolder = null; }
async function refresh() { await load(); if (cur) cur = node(cur.id) && !node(cur.id).trashed ? node(cur.id) : null; drawTree(); drawCrumb(); }
async function change(id, fields, touch = true) {
  if (fields.md) { const x = extract(fields.md); for (const a of x.assets) await db.putAsset(a); fields.md = x.md; }
  await db.patch(id, touch ? { ...fields, updated: Date.now() } : fields); db.announce({ type: 'changed', id }); await refresh(); syncSoon(); }

// ---------- note list ----------
function reveal(id) { for (let n = node(node(id)?.parent), i = 0; n && i < 50; n = node(n.parent), i++) openFolders.add(n.id); saveOpen(); }
const saveOpen = () => localStorage.setItem('open', JSON.stringify([...openFolders]));
// Sorting: by when a note was added, when the answer was given, or by title. Folders stay on top, by name.
let sort = localStorage.getItem('sort') || 'created', back = localStorage.getItem('sort-back') === '1';
const timeOf = (n) => (sort === 'answered' ? n.answered || n.created : n.created);
const byChoice = (a, b) => (sort === 'title' ? a.title.localeCompare(b.title, locale(), { numeric: true }) : timeOf(b) - timeOf(a) || b.created - a.created) * (back ? -1 : 1);
const clock = (ms) => { // short: the hour for today, the day for this year
  const d = new Date(ms), now = new Date(), o = d.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' };
  return d.toDateString() === now.toDateString() ? d.toLocaleTimeString(locale(), { hour: 'numeric', minute: '2-digit' }) : d.toLocaleString(locale(), { ...o, month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
};
const full = (ms) => new Date(ms).toLocaleString(locale(), { dateStyle: 'medium', timeStyle: 'short' });
const times = (n) => [n.answered && t('answeredAt', { t: full(n.answered) }), t('addedAt', { t: full(n.created) })].filter(Boolean);
function drawSort() { $('#sort').value = sort; $('#dir').textContent = t(sort === 'title' ? (back ? 'dirZa' : 'dirAz') : (back ? 'dirOld' : 'dirNew')); }
$('#sort').onchange = (e) => { sort = e.target.value; back = false; localStorage.setItem('sort', sort); localStorage.setItem('sort-back', '0'); drawSort(); drawTree(); };
$('#dir').onclick = () => { back = !back; localStorage.setItem('sort-back', back ? '1' : '0'); drawSort(); drawTree(); };

function drawTree() {
  if (renaming && tree.querySelector('input')) return;
  const q = $('#q').value.trim(); if (q) return drawSearch(q);
  const frag = document.createDocumentFragment();
  const draw = (parent, depth) => {
    const list = kids(parent);
    const folders = list.filter((n) => n.type === 'folder').sort((a, b) => a.title.localeCompare(b.title, locale(), { numeric: true }));
    const docs = list.filter((n) => n.type === 'doc').sort(byChoice);
    for (const f of folders) { frag.append(row(f, depth)); if (openFolders.has(f.id)) draw(f.id, depth + 1); }
    for (const d of docs) frag.append(row(d, depth));
  };
  draw(null, 0);
  if (!frag.childNodes.length) frag.append(el('p', { className: 'hint', textContent: t('noNotes') }));
  const trashed = nodes.filter((n) => n.trashed && n.type === 'doc').sort((a, b) => b.trashed - a.trashed);
  if (trashed.length) {
    const r = el('div', { className: 'row', style: 'margin-top:14px' });
    r.append(el('button', { className: 'name', type: 'button', onclick: () => { trashOpen = !trashOpen; drawTree(); } }, el('span', { className: 'tw', textContent: trashOpen ? '▼' : '▶' }), el('span', { className: 't', textContent: t('trash', { n: trashed.length }) })));
    frag.append(r);
    if (trashOpen) for (const d of trashed) {
      const line = el('div', { className: 'row', style: 'padding-left:16px' });
      const b = el('button', { className: 'name', type: 'button', onclick: () => showMenu(b, [[t('restore'), () => restore([d.id])], [t('wipe'), () => wipe([d]), 'danger'], trashed.length > 1 && [t('wipeAll', { n: trashed.length }), () => wipe(trashed), 'danger']]) }, el('span', { className: 'tw' }), el('span', { className: 't', textContent: d.title }));
      line.append(b); frag.append(line);
    }
  }
  tree.replaceChildren(frag);
  const i = renaming && tree.querySelector('input'); if (i) { i.focus(); i.select(); }
}
function row(n, depth) {
  const folder = n.type === 'folder';
  const r = el('div', { className: 'row ' + n.type + (cur && cur.id === n.id ? ' sel' : ''), draggable: true }); r.style.paddingLeft = depth * 14 + 'px'; r.dataset.id = n.id;
  if (renaming === n.id) {
    const i = el('input', { value: n.title, ariaLabel: t('name') });
    const done = async (ok) => { if (renaming !== n.id) return; renaming = null; const v = i.value.trim(); if (ok && v && v !== n.title) await change(n.id, { title: v, untitled: false }); else drawTree(); if (cur && cur.id === n.id) draw(); };
    i.onkeydown = (e) => { if (e.isComposing) return; if (e.key === 'Enter') done(true); if (e.key === 'Escape') done(false); e.stopPropagation(); };
    i.onblur = () => done(true); r.draggable = false; r.append(el('span', { className: 'tw' }), i); return r;
  }
  const name = el('button', { className: 'name', type: 'button', title: n.title }, el('span', { className: 'tw', textContent: folder ? (openFolders.has(n.id) ? '▼' : '▶') : '' }), el('span', { className: 't', textContent: n.title }));
  if (folder) name.setAttribute('aria-expanded', openFolders.has(n.id));
  if (folder && saveFolder === n.id) name.append(el('span', { className: 'here', textContent: t('here') }));
  if (!folder) { // second line: where it came from, and the time the list is sorted by
    const when = sort === 'answered' && !n.answered && n.meta?.source ? t('addedAt', { t: clock(n.created) }) : clock(timeOf(n));
    name.append(el('span', { className: 'sub', textContent: [n.meta?.source && srcName(n.meta.source), when].filter(Boolean).join(' · ') })); name.title = [n.title, ...times(n)].join('\n');
  }
  name.onclick = () => { if (folder) { openFolders.has(n.id) ? openFolders.delete(n.id) : openFolders.add(n.id); saveOpen(); drawTree(); } else show(n.id); };
  name.onkeydown = (e) => { if (e.key === 'F2') { renaming = n.id; drawTree(); } if (e.key === 'Delete' || (e.key === 'Backspace' && e.metaKey)) trash(n); };
  const dots = el('button', { className: 'dots', type: 'button', textContent: '⋯', ariaLabel: t('menuFor', { t: n.title }), onclick: () => rowMenu(dots, n) });
  r.oncontextmenu = (e) => { e.preventDefault(); rowMenu(dots, n); };
  r.append(name, dots);
  r.ondragstart = (e) => { e.dataTransfer.setData('text/pockenotes', n.id); e.dataTransfer.effectAllowed = 'move'; e.stopPropagation(); };
  if (folder) dropTarget(r, n.id);
  return r;
}
function dropTarget(elm, folderId) {
  elm.addEventListener('dragover', (e) => { if (!e.dataTransfer.types.includes('text/pockenotes')) return; e.preventDefault(); e.stopPropagation(); elm.classList.add('drop'); });
  elm.addEventListener('dragleave', () => elm.classList.remove('drop'));
  elm.addEventListener('drop', (e) => { const id = e.dataTransfer.getData('text/pockenotes'); elm.classList.remove('drop'); if (!id) return; e.preventDefault(); e.stopPropagation(); move(id, folderId); });
}
dropTarget(tree, null);
function rowMenu(anchor, n) {
  const folder = n.type === 'folder';
  showMenu(anchor, [
    folder && saveFolder !== n.id && [t('setHere'), async () => { await chrome.storage.local.set({ folder: n.id }); refresh(); toast(t('setHereDone', { t: n.title })); }],
    folder && saveFolder === n.id && [t('unsetHere'), async () => { await chrome.storage.local.set({ folder: null }); refresh(); }],
    folder && [t('newNoteIn'), () => newDoc('', n.id)], folder && [t('newFolderIn'), () => newFolder(n.id)],
    [t('rename'), () => { renaming = n.id; drawTree(); }],
    [t('move'), () => moveMenu(anchor, n)],
    [t('del'), () => trash(n), 'danger'],
  ]);
}
function moveMenu(anchor, n) {
  const bad = new Set([n.id, n.parent, ...under(n.id).map((x) => x.id)]);
  const opts = [{ id: null, path: t('topLevel') }, ...db.folderOptions(nodes, locale())].filter((o) => !bad.has(o.id));
  if (!opts.length) return toast(t('noFolders'));
  const a = [...tree.querySelectorAll('.row')].find((r) => r.dataset.id === n.id) || anchor;
  showMenu(a, opts.map((o) => [o.path, () => move(n.id, o.id)]));
}
async function move(id, parent) {
  const n = node(id); if (!n || n.parent === parent || id === parent || under(id).some((x) => x.id === parent)) return;
  if (parent) openFolders.add(parent); saveOpen(); await change(id, { parent }, false);
}
async function trash(n) {
  const list = [n, ...(n.type === 'folder' ? under(n.id) : [])].filter((x) => !x.trashed); const now = Date.now();
  if (cur && list.some((x) => x.id === cur.id)) { await commit(); cur = null; }
  for (const x of list) await db.patch(x.id, { trashed: now });
  db.announce({ type: 'changed' }); await refresh(); if (!cur) draw(); syncSoon();
  toast(t('trashed', { t: n.title }), t('undo'), () => restore(list.map((x) => x.id)));
}
async function restore(ids) {
  for (const id of ids) {
    await db.patch(id, { trashed: null });
    for (let p = node(node(id)?.parent), i = 0; p && i < 50; p = node(p.parent), i++) if (p.trashed) await db.patch(p.id, { trashed: null });
  }
  db.announce({ type: 'changed' }); await refresh(); syncSoon();
}
async function wipe(list) {
  if (!confirm(t('wipeAsk', { n: list.length }))) return;
  for (const d of list) await db.removeRaw(d.id);
  const used = new Set((await db.all()).flatMap((n) => refs(n.md || ''))); for (const id of await db.assetIds()) if (!used.has(id)) await db.removeAsset(id);
  db.announce({ type: 'changed' }); refresh();
}
function drawSearch(q) {
  const terms = q.toLowerCase().split(/\s+/); const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const hl = (s) => esc(s).replace(new RegExp('(' + terms.map((w) => esc(w).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')', 'gi'), '<mark>$1</mark>');
  const hits = nodes.filter((n) => n.type === 'doc' && !n.trashed).map((n) => {
    const title = n.title.toLowerCase(), all = (n.title + '\n' + (n.meta?.question || '') + '\n' + n.md).toLowerCase();
    return terms.every((w) => all.includes(w)) ? { n, score: terms.filter((w) => title.includes(w)).length } : null;
  }).filter(Boolean).sort((a, b) => b.score - a.score || byChoice(a.n, b.n)).slice(0, 100);
  tree.replaceChildren(...(hits.length ? hits.map(({ n }) => {
    const body = n.md.replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\]\([^)]*\)/g, ']').replace(/\[!box[^\]]*\]|^[> ]+/gm, ' ').replace(/\s+/g, ' '), i = Math.max(0, Math.min(...terms.map((w) => { const k = body.toLowerCase().indexOf(w); return k < 0 ? 1e9 : k; })));
    const s = i === 1e9 ? 0 : Math.max(0, i - 24); const b = el('button', { className: 'hit' + (cur?.id === n.id ? ' sel' : ''), type: 'button', onclick: () => show(n.id, terms) });
    b.innerHTML = `<b>${hl(n.title)}</b><span>${(s ? '…' : '') + hl(body.slice(s, s + 130))}</span>`; return b;
  }) : [el('p', { className: 'hint', textContent: t('noHits', { q }) })]));
}
$('#q').addEventListener('input', drawTree);

// ---------- page ----------
function drawCrumb() {
  $('#crumb').textContent = cur ? db.folderPath(nodes, cur.parent).join(' / ') : '';
  for (const b of ['#edit', '#copy']) $(b).disabled = !cur;
  $('#edit').textContent = t(editing ? 'done' : 'edit'); $('#edit').classList.toggle('on', editing);
  document.title = cur ? cur.title + ' – pockénotes' : 'pockénotes';
}
async function show(id, terms) {
  await commit(); await load(); const n = node(id); if (!n || n.trashed || n.type !== 'doc') return;
  cur = n; editing = false; if (!$('#q').value) reveal(id); localStorage.setItem('last', id);
  document.body.classList.remove('side-open'); drawTree(); draw(); page.scrollTop = 0;
  if (terms) { // scroll to the first match
    const w = document.createTreeWalker(page.querySelector('.body'), NodeFilter.SHOW_TEXT);
    while (w.nextNode()) if (terms.some((x) => w.currentNode.nodeValue.toLowerCase().includes(x))) { w.currentNode.parentElement.scrollIntoView({ block: 'center' }); break; }
  }
}
function draw() {
  drawCrumb();
  if (!cur) return page.replaceChildren(emptyView());
  if (editing) return drawFull();
  const d = el('article', { className: 'doc' });
  const title = el('textarea', { className: 'title', value: cur.title, rows: 1, spellcheck: false, ariaLabel: t('title') });
  title.onkeydown = (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); title.blur(); } };
  title.onblur = () => { const v = title.value.replace(/\s+/g, ' ').trim(); if (cur && v && v !== cur.title) change(cur.id, { title: v, untitled: false }); };
  d.append(title);
  const m = cur.meta || {}; const info = el('p', { className: 'info' });
  if (m.source) info.append(el('span', { textContent: srcName(m.source) }));
  for (const x of times(cur)) info.append(el('span', { textContent: x }));
  if (/^https:/.test(m.url || '')) info.append(el('a', { href: m.url, target: '_blank', rel: 'noopener', textContent: t('openChat') }));
  d.append(info);
  if (m.question) {
    const q = el('details', { className: 'ask' }); q.append(el('summary', { textContent: t('myQuestion') + m.question.split('\n')[0] }));
    q.append(el('p', { textContent: m.question })); d.append(q);
  }
  const body = el('div', { className: 'body' }); fillBlocks(body); d.append(body);
  d.append(el('button', { className: 'more-note', type: 'button', textContent: t(cur.md ? 'addMemo' : 'startWriting'), onclick: (e) => editBlock(e.currentTarget, null) }));
  page.replaceChildren(d);
}
function fillBlocks(body) {
  body.replaceChildren(...renderBlocks(cur.md).map((b) => {
    const n = el('div', { className: 'blk' }); setHtml(n, b.html);
    n.append(el('button', { className: 'pen', type: 'button', textContent: t('fix'), ariaLabel: t('fixThis'), onclick: () => editBlock(n, b) })); return n;
  }));
}
function editBlock(where, b) {
  if (blockEd) { const i = b && b.a; commit().then(() => { if (b) { const x = renderBlocks(cur.md).find((k) => k.a === i); const n = x && page.querySelectorAll('.blk')[renderBlocks(cur.md).findIndex((k) => k.a === i)]; if (n) editBlock(n, x); } }); return; }
  const lines = cur.md.split('\n'); let end = b ? b.b : 0;
  if (b) while (end > b.a + 1 && !lines[end - 1].trim()) end--;
  const src = b ? lines.slice(b.a, end).join('\n') : '';
  const ta = el('textarea', { value: src, spellcheck: false, ariaLabel: t('source') }), pv = el('div', { className: 'pv body' });
  const paint = () => { setHtml(pv, renderHtml(ta.value)); }; paint();
  const box = el('div', { className: 'ed' }, ta, pv, el('div', { className: 'foot' }, el('span', { textContent: t('tabHint') }), el('span', { className: 'grow' }), el('button', { className: 'btn primary', type: 'button', textContent: t('done'), onclick: () => commit() })));
  const id = cur.id;
  blockEd = async () => {
    blockEd = null; const fresh = await db.get(id); if (!fresh) return;
    if (ta.value === src) return;
    const L = fresh.md.split('\n');
    if (!b) fresh.md = (fresh.md.trimEnd() + '\n\n' + ta.value.trimEnd()).trim();
    else if (L.slice(b.a, end).join('\n') === src) { L.splice(b.a, end - b.a, ...(ta.value.trim() ? ta.value.replace(/\s+$/, '').split('\n') : [])); fresh.md = L.join('\n').replace(/\n{4,}/g, '\n\n').trim(); }
    else fresh.md = fresh.md.trimEnd() + '\n\n' + ta.value; // changed in another window meanwhile: append, so nothing is lost
    const f = { md: fresh.md }; if (fresh.untitled && fresh.md) { f.title = db.titleFrom(fresh.md, '', t('newNote')); f.untitled = false; }
    await change(id, f);
  };
  attachEditor(ta); ta.addEventListener('input', paint);
  ta.addEventListener('keydown', (e) => { if (!e.isComposing && (e.key === 'Escape' || (e.key === 'Enter' && (e.metaKey || e.ctrlKey)))) { e.preventDefault(); e.stopPropagation(); commit(); } });
  where.replaceWith(box); ta.focus(); ta.setSelectionRange(src.length, src.length);
}
let fullT = null, fullSave = null;
function drawFull() {
  const id = cur.id, ta = el('textarea', { value: cur.md, spellcheck: false, ariaLabel: t('source') }), pv = el('div', { className: 'body' });
  const paint = () => { setHtml(pv, renderHtml(ta.value)); }; paint();
  let last = cur.md;
  fullSave = async () => { clearTimeout(fullT); if (ta.value === last) return; last = ta.value; const f = { md: ta.value }; if (cur?.untitled && ta.value.trim()) f.title = db.titleFrom(ta.value, '', t('newNote')); await change(id, f); };
  attachEditor(ta);
  let pT; ta.addEventListener('input', () => { clearTimeout(pT); pT = setTimeout(paint, 120); clearTimeout(fullT); fullT = setTimeout(() => fullSave?.(), 500); });
  ta.addEventListener('scroll', () => { const k = ta.scrollTop / Math.max(1, ta.scrollHeight - ta.clientHeight); pv.scrollTop = k * (pv.scrollHeight - pv.clientHeight); }, { passive: true });
  page.replaceChildren(el('div', { className: 'full' }, ta, pv)); ta.focus(); ta.setSelectionRange(0, 0);
}
async function commit() { // save whatever is being edited, then redraw
  const top = page.scrollTop;
  if (blockEd) { await blockEd(); draw(); page.scrollTop = top; }
  if (fullSave) { await fullSave(); fullSave = null; }
}
async function toggleEdit() { await commit(); editing = !editing; draw(); }
$('#edit').onclick = toggleEdit;
$('#copy').onclick = async () => { await commit(); await navigator.clipboard.writeText(await withPictures(cur.md)); toast(t('copiedMd')); };
async function withPictures(md) { // elsewhere a pocket: reference means nothing, so put small pictures back into the text
  const by = new Map(); for (const id of refs(md)) { const a = await db.getAsset(id), u = a && toUrl(a); if (u && u.length < 3e5) by.set(id, u.replace(/[()']/g, (c) => '%' + c.charCodeAt(0).toString(16))); }
  return md.replace(/!\[([^\]]*)\]\(pocket:([a-z0-9]+\.\w+)\)/g, (_, alt, id) => (by.has(id) ? `![${alt}](${by.get(id)})` : `*[image${alt ? ': ' + alt : ''}]*`));
}
$('#popout').onclick = () => chrome.runtime.sendMessage({ type: 'open-window', id: cur?.id });
$('#popout').hidden = !inPanel;
page.addEventListener('click', async (e) => {
  const b = e.target.closest('.copy-code'); if (!b) return;
  await navigator.clipboard.writeText(b.closest('.code').querySelector('pre').textContent); b.textContent = t('copied'); setTimeout(() => (b.textContent = t('copy')), 1400);
});
addEventListener('pagehide', () => { if (blockEd) blockEd(); if (fullSave) fullSave(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && fullSave) fullSave(); });

const mac = /Mac/.test(navigator.platform);
function emptyView() {
  const v = el('section', { className: 'empty' }); const k = `<kbd>${mac ? '⌘ ⇧ 8' : 'Ctrl Shift 8'}</kbd>`;
  v.innerHTML = `<h1>${t('emptyTitle')}</h1><ol><li>${t('empty1')}</li><li>${t('empty2', { k })}</li><li>${t('empty3')}</li></ol>`;
  return v;
}

// ---------- create ----------
async function newDoc(md = '', parent = cur ? cur.parent : saveFolder, extra = {}) {
  await commit(); const { doc } = await db.addDoc({ md, title: md ? undefined : t('newNote'), untitled: !md, folder: parent, ...extra }); $('#q').value = ''; await show(doc.id); syncSoon();
  if (!md) page.querySelector('.more-note').click();
}
async function newFolder(parent = null) { const f = await db.addFolder(t('newFolder'), parent); if (parent) openFolders.add(parent); renaming = f.id; $('#q').value = ''; await load(); drawTree(); syncSoon(); }
$('#new-doc').onclick = () => newDoc(); $('#new-folder').onclick = () => newFolder(null);
$('#paste').onclick = async () => {
  const got = { text: '', html: '' };
  try { for (const it of await navigator.clipboard.read()) { for (const [mime, k] of [['text/plain', 'text'], ['text/html', 'html']]) if (it.types.includes(mime)) got[k] = await (await it.getType(mime)).text(); } }
  catch { try { got.text = await navigator.clipboard.readText(); } catch { return toast(t('clipDenied')); } }
  const md = fromClipboard(got); if (!md) return toast(t('clipNone'));
  await newDoc(md, saveFolder, { source: 'Clipboard' });
};
$('#open-side').onclick = () => document.body.classList.add('side-open');
$('#close-side').onclick = $('#scrim').onclick = () => document.body.classList.remove('side-open');
$('#opt-panel').onchange = (e) => chrome.storage.local.set({ openPanel: e.target.checked });

// ---------- settings and language ----------
const srcName = (s) => (s === 'Clipboard' ? t('clipboard') : s);
function setHtml(n, html) { // Korean reads best without breaks inside words; Chinese and Japanese need them
  n.innerHTML = html; n.classList.toggle('ko', /[\uac00-\ud7a3]/.test(n.textContent)); n.querySelectorAll('.copy-code').forEach((b) => (b.textContent = t('copy')));
  n.querySelectorAll('img[data-asset]').forEach(async (i) => { const a = await db.getAsset(i.dataset.asset); if (a) { i.src = toUrl(a); const on = needs(a); if (on) i.classList.add('on-' + on); } });
}
function label() { // fill in every element marked with data-t (text), data-tip (tooltip) or data-aria
  document.documentElement.lang = getLang() === 'zh' ? 'zh-Hans' : getLang();
  for (const n of document.querySelectorAll('[data-t]')) n.textContent = t(n.dataset.t);
  for (const n of document.querySelectorAll('[data-tip]')) n.title = t(n.dataset.tip);
  for (const n of document.querySelectorAll('[data-aria]')) n.ariaLabel = t(n.dataset.aria);
  $('#q').placeholder = t('search'); $('#lang').value = getLang(); drawSort(); drawShortcut();
}
async function relabel() { await commit(); label(); drawTree(); if (diskState === 'ok') { drawDisk(); runSync(); } else drawDisk(diskMsg); draw(); }
async function drawShortcut() {
  const c = (await chrome.commands.getAll()).find((x) => x.name === 'save-clipboard');
  $('#keys').textContent = c?.shortcut ? t('shortcutSub', { k: c.shortcut }) : t('shortcutNone');
}
$('#lang').append(...Object.entries(LANGS).map(([value, name]) => el('option', { value, textContent: name, lang: value })));
$('#lang').onchange = (e) => chrome.storage.local.set({ lang: e.target.value });
$('#open-settings').onclick = () => { drawShortcut(); $('#settings').showModal(); };
$('#settings').addEventListener('click', (e) => { if (e.target === $('#settings')) $('#settings').close(); });
$('#close-settings').onclick = () => $('#settings').close();
$('#keys-change').onclick = () => chrome.tabs.create({ url: 'chrome://extensions/shortcuts' });

// ---------- folder on disk ----------
let root = null, diskState = 'none', syncT, syncing = false, again = false, diskMsg = '';
function drawDisk(msg = '') {
  const b = $('#disk'); b.className = 'disk' + (diskState === 'ok' ? ' ok' : diskState === 'ask' || diskState === 'error' ? ' warn' : '');
  const f = root?.name; diskMsg = msg;
  const [head, sub] = { none: [t('diskNone'), t('diskNoneSub')], ask: [t('diskAsk'), t('diskAskSub', { f })], ok: [t('diskOk', { f }), msg || t('diskOkSub')], error: [t('diskErr'), msg] }[diskState];
  b.replaceChildren(el('b', { textContent: head }), el('br'), sub);
}
async function initDisk() {
  root = (await db.kvGet('root')) || null;
  if (root) diskState = (await root.queryPermission({ mode: 'readwrite' })) === 'granted' ? 'ok' : 'ask';
  drawDisk(); if (diskState === 'ok') await runSync();
}
async function link() {
  if (inPanel) { chrome.tabs.create({ url: chrome.runtime.getURL('app.html?wide&link') }); return; } // the folder picker is unreliable inside a side panel
  let h; try { h = await showDirectoryPicker({ id: 'pockenotes', mode: 'readwrite', startIn: 'documents' }); } catch { return; }
  await useRoot(h);
}
export async function useRoot(h) {
  let vault = false; try { await h.getDirectoryHandle('.obsidian'); vault = true; } catch {}
  if (vault) { // in an Obsidian vault, only ever touch one subfolder of our own ('AI 답변' is the name used before 1.1)
    let own = null; for (const name of ['Pockenotes', 'AI 답변']) { try { own ||= await h.getDirectoryHandle(name); } catch {} }
    h = own || await h.getDirectoryHandle('Pockenotes', { create: true });
  }
  for (const n of await db.all()) if (n.disk) await db.patch(n.id, { disk: null });
  await db.kvSet('root', h); root = h; diskState = 'ok'; db.announce({ type: 'disk' }); await runSync();
  toast(t(vault ? 'linkedVault' : 'linked', { f: h.name }));
}
$('#disk').onclick = () => {
  if (diskState === 'ask') return root.requestPermission({ mode: 'readwrite' }).then((p) => { if (p === 'granted') { diskState = 'ok'; db.announce({ type: 'disk' }); runSync(); } });
  if (diskState === 'none') return link();
  showMenu($('#disk'), [[t('syncNow'), runSync], [t('changeFolder'), link], [t('unlink'), async () => { await db.kvSet('root', null); for (const n of nodes) if (n.disk) await db.patch(n.id, { disk: null }); root = null; diskState = 'none'; drawDisk(); db.announce({ type: 'disk' }); }]]);
};
const syncSoon = () => { if (diskState === 'ok') { clearTimeout(syncT); syncT = setTimeout(runSync, 900); } };
async function runSync() {
  if (!root) return; if (syncing) { again = true; return; } syncing = true;
  try {
    if ((await root.queryPermission({ mode: 'readwrite' })) !== 'granted') { diskState = 'ask'; drawDisk(); return; }
    const r = await disk.sync(root); diskState = 'ok';
    drawDisk(t('synced', { t: new Date().toLocaleTimeString(locale(), { hour: 'numeric', minute: '2-digit' }) }));
    if (r.read || r.trashed || r.conflicts) { db.announce({ type: 'changed' }); await refresh(); if (!editing && !blockEd) draw(); }
    if (r.conflicts) toast(t('conflicts', { n: r.conflicts }));
  } catch (e) { console.error('[pockénotes] sync', e); diskState = 'error'; drawDisk(e.name === 'NotFoundError' ? t('folderGone') : e.message); }
  finally { syncing = false; if (again) { again = false; runSync(); } }
}

// ---------- start ----------
db.onChange(async (m) => {
  if (m.type === 'disk') { await initDisk(); return; }
  if (m.type === 'show') { if (inPanel || !document.hidden) { await show(m.id); syncSoon(); } return; }
  const before = cur && cur.md + cur.title; await refresh(); syncSoon();
  if (!editing && !blockEd && (cur ? cur.md + cur.title : null) !== before && document.activeElement?.className !== 'title') draw();
});
addEventListener('focus', () => { if (diskState === 'ok' && !blockEd && !editing) syncSoon(); });
(async () => {
  await initLang(relabel); await db.tidyPictures().catch((e) => console.error('[pockénotes] pictures', e)); await load(); $('#opt-panel').checked = (await chrome.storage.local.get({ openPanel: true })).openPanel; label();
  const { show: s } = await chrome.storage.session.get('show');
  const want = location.hash.slice(1) || (s && Date.now() - s.at < 20000 && s.id) || localStorage.getItem('last');
  if (want && node(want) && !node(want).trashed) await show(want); else { drawTree(); draw(); }
  await initDisk();
  if (new URLSearchParams(location.search).has('link') && diskState !== 'ok') { document.body.classList.add('side-open'); toast(t('whichFolder'), t('choose'), link); }
})();
window.__pockenotes = { useRoot, runSync, db };
