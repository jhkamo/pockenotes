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
