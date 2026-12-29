import * as db from './db.js';
import { t, initLang, locale } from './i18n.js';

const ready = initLang(() => menuTitle());

chrome.sidePanel?.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {});
const appUrl = (q = '') => chrome.runtime.getURL('app.html') + q;
const openWindow = (q = '') => chrome.windows.create({ url: appUrl(q), type: 'popup', width: 1080, height: 820 });
if (!chrome.sidePanel) chrome.action.onClicked.addListener(() => openWindow());

const menuTitle = () => chrome.contextMenus.update('save-selection', { title: t('ctxSave') }, () => void chrome.runtime.lastError);
chrome.runtime.onInstalled.addListener(async () => {
  await ready; chrome.contextMenus.removeAll(() => chrome.contextMenus.create({ id: 'save-selection', title: t('ctxSave'), contexts: ['selection'] }));
});

const pref = async () => (await chrome.storage.local.get({ folder: null, openPanel: true }));

chrome.runtime.onMessage.addListener((m, sender, reply) => {
  // A side panel can only be opened right after a click, so this comes first and the answer follows.
  if (m.type === 'open-panel') { if (sender.tab && chrome.sidePanel) chrome.sidePanel.open({ windowId: sender.tab.windowId }).catch(() => {}); return; }
  if (m.type === 'save') {
    (async () => {
      const folder = m.folder !== undefined ? m.folder : (await pref()).folder;
      if (m.folder !== undefined) await chrome.storage.local.set({ folder: m.folder });
      const { doc, existed, refreshed } = await db.addDoc({ ...m.data, folder });
      await chrome.storage.session.set({ show: { id: doc.id, at: Date.now() } });
      db.announce({ type: 'show', id: doc.id });
      const nodes = await db.all();
      reply({ ok: true, id: doc.id, existed, refreshed, title: doc.title, folder: db.folderPath(nodes, doc.parent).join(' / ') });
    })().catch((e) => reply({ ok: false, error: String(e) }));
    return true;
  }
  if (m.type === 'folders') {
    (async () => reply({ folders: db.folderOptions(await db.all(), locale()), ...(await pref()) }))();
    return true;
  }
  if (m.type === 'open-window') { openWindow(m.id ? '?wide#' + m.id : '?wide'); }
});

// For desktop apps: press "copy" in the app, then the global shortcut saves the clipboard as a note.
chrome.commands.onCommand.addListener(async (c) => {
  if (c !== 'save-clipboard') return; await ready;
  if (!(await chrome.offscreen.hasDocument())) await chrome.offscreen.createDocument({ url: 'offscreen.html', reasons: ['CLIPBOARD'], justification: 'Save a copied answer as a note' });
  const md = await chrome.runtime.sendMessage({ type: 'read-clipboard' });
  chrome.offscreen.closeDocument().catch(() => {});
  if (!md) return notify('', t('clipEmpty'), t('clipEmptyMsg'));
  const { folder } = await pref();
  const { doc, existed } = await db.addDoc({ md, source: 'Clipboard', folder });
  notify(doc.id, t(existed ? 'already' : 'clipSaved'), doc.title);
});
const notify = (id, title, message) => chrome.notifications.create('note:' + id + ':' + Date.now(), { type: 'basic', iconUrl: 'icons/128.png', title, message });
chrome.notifications.onClicked.addListener((nid) => { const id = nid.split(':')[1]; chrome.notifications.clear(nid); openWindow(id ? '?wide#' + id : '?wide'); });

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (chrome.sidePanel && tab) chrome.sidePanel.open({ windowId: tab.windowId }).catch(() => {});
  let r = null;
  try { [{ result: r }] = await chrome.scripting.executeScript({ target: { tabId: tab.id, frameIds: [info.frameId || 0] }, files: ['selection.js'] }); } catch {}
  const md = (r && r.md) || info.selectionText; if (!md) return;
  const { folder } = await pref();
  const { doc } = await db.addDoc({ md, source: (r && r.source) || new URL(tab.url).hostname, url: tab.url, question: (r && r.question) || '', folder });
  await chrome.storage.session.set({ show: { id: doc.id, at: Date.now() } });
  db.announce({ type: 'show', id: doc.id });
});
