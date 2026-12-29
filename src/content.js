// Shows a "Pocket it" button at the top right of the answer under the mouse.
// Nothing is inserted into the site's own layout; the button is only drawn on top.
import { htmlToMarkdown } from './html2md.js';
import { t, initLang } from './i18n.js';
import { answeredAt, watchAnswers } from './when.js';
import { siteFor, unitFrom, bodiesOf, questionFor, idOf } from './sites.js';

const site = siteFor(location.hostname);
if (site && !window.__pockenotes) {
  window.__pockenotes = true; watchAnswers(site);
  const host = document.createElement('pockenotes-button');
  host.style.cssText = 'all:initial;position:fixed;z-index:2147483000;top:0;left:0;width:0;height:0';
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `<style>
    :host{color-scheme:light dark}
    *{box-sizing:border-box;font:600 12.5px/1 -apple-system,"Apple SD Gothic Neo","Segoe UI","Malgun Gothic",sans-serif}
    .bar{position:fixed;display:none;border-radius:8px;overflow:hidden;box-shadow:0 1px 2px #0003,0 4px 14px #0002;background:#14513f;color:#fff}
    .bar.on{display:flex}
    .bar button{all:unset;box-sizing:border-box;cursor:pointer;height:30px;padding:0 11px;display:flex;align-items:center;font:inherit;color:inherit}
    .bar button:hover{background:#1c6a53}.bar button:focus-visible{outline:2px solid #9fe0c8;outline-offset:-3px}
    .more{border-left:1px solid #ffffff40;padding:0 8px!important}
    .bar.saved{background:#e6f2ed;color:#14513f}.bar.saved button:hover{background:#d5e9e1}.bar.saved .more{border-color:#14513f33}
    .menu{position:fixed;display:none;min-width:190px;max-width:300px;max-height:300px;overflow:auto;padding:5px;border-radius:10px;background:#fff;color:#1b2422;box-shadow:0 2px 4px #0002,0 10px 32px #0003}
    .menu.on{display:block}
    .menu b{display:block;padding:7px 9px 6px;font-size:11.5px;color:#5c6a66}
    .menu button{all:unset;box-sizing:border-box;display:block;width:100%;padding:9px;border-radius:6px;cursor:pointer;font-weight:500;line-height:1.3}
    .menu button:hover,.menu button:focus-visible{background:#e6f2ed}
    .toast{position:fixed;left:50%;bottom:28px;transform:translateX(-50%);display:none;max-width:min(520px,90vw);padding:12px 16px;border-radius:10px;background:#1b2422;color:#fff;font-weight:500;line-height:1.45;box-shadow:0 8px 30px #0004}
    .toast.on{display:block}
  </style><div class="bar"><button class="save"></button><button class="more">▾</button></div><div class="menu"></div><div class="toast" role="status"></div>`;
  document.documentElement.append(host);
  const bar = root.querySelector('.bar'), menu = root.querySelector('.menu'), toast = root.querySelector('.toast'), saveBtn = root.querySelector('.save');
  let unit = null, hideT, toastT, openPanel = true;
  const saved = new WeakMap(); // answer -> its length when it was saved
  const alive = () => !!chrome.runtime?.id;
  chrome.storage.local.get({ openPanel: true }).then((v) => (openPanel = v.openPanel));
  chrome.storage.onChanged.addListener((c) => { if (c.openPanel) openPanel = c.openPanel.newValue; });

  const say = (text, ms = 2600) => { toast.textContent = text; toast.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => toast.classList.remove('on'), ms); };
  const isSaved = (u) => saved.has(u) && saved.get(u) === u.textContent.length;
  function label() { const s = isSaved(unit); bar.classList.toggle('saved', s); saveBtn.textContent = t(s ? 'pocketed' : 'pocket'); }
  const tips = () => { saveBtn.title = t('pocketTip'); const m = root.querySelector('.more'); m.title = m.ariaLabel = t('pickFolder'); if (unit) label(); };
  initLang(tips).then(tips);
  function place() {
    if (!unit || !unit.isConnected) return hide();
    const r = unit.getBoundingClientRect();
    if (r.bottom < 80 || r.top > innerHeight - 40 || !r.width) { bar.classList.remove('on'); return; }
    bar.classList.add('on');
    const w = bar.offsetWidth;
    // in a long answer, stay at the top of the part that is visible
    bar.style.top = Math.max(64, Math.min(r.top - 2, r.bottom - 34)) + 'px';
    const outside = r.right + 10 + w < innerWidth - 16;
    bar.style.left = Math.min(outside ? r.right + 10 : r.right - w, innerWidth - w - 16) + 'px';
  }
  function hide() { if (menu.classList.contains('on')) return; unit = null; bar.classList.remove('on'); }
  document.addEventListener('mouseover', (e) => {
    if (e.target === host) { clearTimeout(hideT); return; }
    const u = unitFrom(site, e.target);
    if (u) { clearTimeout(hideT); if (u !== unit) { menu.classList.remove('on'); unit = u; label(); } place(); }
    else if (unit) { clearTimeout(hideT); hideT = setTimeout(hide, 700); }
  }, { passive: true, capture: true });
  bar.addEventListener('mouseenter', () => clearTimeout(hideT));
  let raf; const onScroll = () => { if (unit && !raf) raf = requestAnimationFrame(() => { raf = 0; place(); }); };
  addEventListener('scroll', onScroll, { passive: true, capture: true }); addEventListener('resize', onScroll, { passive: true });
  document.addEventListener('mousedown', (e) => { if (e.target !== host) menu.classList.remove('on'); }, true);

  // Site pictures sit behind a login or expire, so store a copy. If the site does not allow it, the link stays.
  async function keepPictures(md) {
    for (const u of new Set([...md.matchAll(/!\[[^\]]*\]\(((?:https?|blob):[^)\s]+)\)/g)].map((m) => m[1]))) {
      let to = null;
      try {
        const b = await (await fetch(u, { signal: AbortSignal.timeout(8000) })).blob();
        if (/^image\/(png|jpeg|gif|webp|svg\+xml)$/.test(b.type) && b.size < 12e6) to = await new Promise((res, rej) => { const f = new FileReader(); f.onload = () => res(f.result); f.onerror = rej; f.readAsDataURL(b); });
      } catch {}
      if (to) md = md.replaceAll(`](${u})`, () => `](${to})`); else if (u.startsWith('blob:')) md = md.replaceAll(`](${u})`, () => '](about:blank)').replace(/!\[([^\]]*)\]\(about:blank\)/g, (_, alt) => `*[image${alt ? ': ' + alt : ''}]*`);
    }
    return md;
  }

  async function save(folder) {
    menu.classList.remove('on');
    if (!alive()) return say(t('reloadPage'));
    const u = unit; if (!u) return;
    if (openPanel) chrome.runtime.sendMessage({ type: 'open-panel' }).catch(() => {});
    const streaming = u.matches('[data-is-streaming="true"]') || u.querySelector('[data-is-streaming="true"]');
    let md = '', lost = 0, hidden = 0;
    try { for (const b of bodiesOf(site, u)) { const r = htmlToMarkdown(b); if (r.md) md += (md ? '\n\n' : '') + r.md; lost += r.mathLost; hidden += r.sourcesLost; } }
    catch (e) { console.error('[pockénotes]', e); return say(t('readFail'), 5000); }
    if (!md) return say(t('nothing'));
    const when = answeredAt(site, u, md); md = await keepPictures(md);
    const msg = { type: 'save', data: { answered: await when, md, question: questionFor(site, u), source: site.name, url: location.href, mid: idOf(u) } };
    if (folder !== undefined) msg.folder = folder;
    let r; try { r = await chrome.runtime.sendMessage(msg); } catch (e) { r = { ok: false, error: e.message }; }
    if (!r || !r.ok) return say(t('saveFail', { e: (r && r.error) || '?' }), 5000);
    saved.set(u, u.textContent.length); if (unit === u) { label(); place(); }
    if (lost) say(t('mathLost', { n: lost }), 7000);
    else if (hidden) say(t('sourcesLost', { n: hidden }), 6000);
    else if (streaming) say(t('partial'), 4000);
    else say(t(r.refreshed ? 'updated' : r.existed ? 'already' : 'saved') + (r.folder ? ` · ${r.folder}` : ''));
  }
  saveBtn.addEventListener('click', () => save());
  root.querySelector('.more').addEventListener('click', async () => {
    if (menu.classList.contains('on')) return menu.classList.remove('on');
    if (!alive()) return say(t('reloadPage'));
    const { folders, folder } = await chrome.runtime.sendMessage({ type: 'folders' });
    menu.replaceChildren(Object.assign(document.createElement('b'), { textContent: t('saveTo') }));
    for (const f of [{ id: null, path: t('topLevel') }, ...folders]) {
      const b = document.createElement('button'); b.textContent = (f.id === folder ? '✓ ' : '') + f.path; b.addEventListener('click', () => save(f.id)); menu.append(b);
    }
    menu.classList.add('on');
    const r = bar.getBoundingClientRect();
    menu.style.left = Math.max(8, r.right - menu.offsetWidth) + 'px'; menu.style.top = Math.min(r.bottom + 6, innerHeight - menu.offsetHeight - 8) + 'px';
  });
}
