// Runs inside ChatGPT's own page. A source chip such as "arXiv +2" shows one address; the others exist only in the
// page's memory, as the list its hover card pages through. When asked, writes that list onto the chip for the converter.
const CHIP = 'a[data-testid="chatgpt-citation"],[data-testid="webpage-citation-pill"],[data-testid*="citation"]';
const bare = (u) => { try { const x = new URL(u); return x.host.replace(/^www\./, '') + x.pathname.replace(/\/$/, ''); } catch { return ''; } };
const flat = (list) => list.flatMap((s) => (s && typeof s === 'object' ? [s, ...(Array.isArray(s.supporting_websites) ? s.supporting_websites : [])] : []));
document.addEventListener('pockenotes-sources', (e) => {
  const root = e.target; if (!root?.querySelectorAll) return;
  for (const chip of root.querySelectorAll(CHIP)) {
    try {
      const key = Object.keys(chip).find((k) => k.startsWith('__reactFiber$')); let fiber = key && chip[key], found = null;
      for (let i = 0; fiber && i < 16 && !found; i++, fiber = fiber.return) {
        const p = fiber.memoizedProps; if (!p || typeof p !== 'object') continue;
        const list = Array.isArray(p.sources) ? p.sources : Array.isArray(p.reference?.items) ? p.reference.items : null;
        if (list?.length) found = flat(list);
      }
      if (!found) continue;
      const out = [], seen = new Set();
      for (const s of found.slice(0, 40)) {
        if (typeof s.url !== 'string' || s.url.length > 2000 || !/^https?:\/\//i.test(s.url) || seen.has(bare(s.url))) continue;
        seen.add(bare(s.url)); out.push({ url: s.url, label: String(s.label || s.attribution || '').slice(0, 80), title: String(s.title || '').slice(0, 300) });
      }
      const href = chip.href || chip.querySelector('a[href]')?.href;
      if (out.length && (!href || seen.has(bare(href)))) chip.setAttribute('data-pockenotes-sources', JSON.stringify(out));
    } catch {}
  }
});

// ChatGPT knows when each answer was given but does not show it. When asked, writes that time onto the answer.
const IDS = 'data-chatgpt-search-message-ids', ID = ['data-message-id', 'data-chatgpt-selection-message-id', IDS];
document.addEventListener('pockenotes-time', (e) => {
  const unit = e.target; if (!unit?.querySelectorAll) return;
  try {
    const ids = new Set(), take = (n) => ID.forEach((a) => (n.getAttribute(a) || '').trim().split(/\s+/).filter(Boolean).forEach((x) => ids.add(x)));
    take(unit); unit.querySelectorAll(ID.map((a) => `[${a}]`).join()).forEach(take); const up = unit.closest('[data-message-id]'); if (up) take(up);
    if (!ids.size) return;
    let best = 0, budget = 6000;
    const add = (m) => { // a message, in either of the two forms the page uses
      if (!m || typeof m !== 'object' || ![m.id, m.messageId, m.latestMessageId].some((x) => ids.has(x))) return;
      if (m.author?.role ? m.author.role !== 'assistant' : m.type !== 'assistant-message') return;
      const t = Number(m.sentAtMs) || Number(m.create_time) || 0; best = Math.max(best, t && t < 1e10 ? t * 1000 : t);
    };
    const snapshot = (v) => { const map = v && typeof v === 'object' && v.renderedConversation?.mapping; if (map) for (const id of ids) if (Object.hasOwn(map, id)) add(map[id]?.message); };
    const el = [unit, ...unit.querySelectorAll('*')].find((n) => Object.keys(n).some((k) => k.startsWith('__reactFiber$')));
    let fiber = el && el[Object.keys(el).find((k) => k.startsWith('__reactFiber$'))];
    for (let i = 0; fiber && i < 400 && !best && budget > 0; i++, fiber = fiber.return) {
      const p = fiber.memoizedProps;
      if (p && typeof p === 'object') for (const list of [p.turn?.messages, p.turn?.items, p.entry?.turn?.items, p.messages, p.allMessages, [p.message], [p.item]]) if (Array.isArray(list)) list.slice(0, 500).forEach(add);
      if (best) break;
      for (let h = fiber.memoizedState, j = 0; h && typeof h === 'object' && j < 200 && budget-- > 0; h = h.next, j++) { snapshot(h.memoizedState); if (Array.isArray(h.memoizedState)) snapshot(h.memoizedState[0]); }
      const memo = fiber.updateQueue?.memoCache?.data;
      if (Array.isArray(memo)) for (const row of memo.slice(0, 32)) if (Array.isArray(row)) for (const v of row.slice(0, 1024)) { if (budget-- < 0) break; snapshot(v); }
    }
    if (best) unit.setAttribute('data-pockenotes-time', String(Math.round(best)));
  } catch {}
});
