// Finds the boxes that a site draws around text (cards, flow diagrams) from what is visible on screen:
// a border on most sides, or a rounded background. No site-specific class names are used, so it works on any page.
const SCAN = 'div,section,article,aside,figure,li,a,span';
const NOT_BOX = 'pre,code,table,blockquote,button,.katex,.katex-display,[data-math],code-block,table-block,[data-testid*="citation"],sup';
const ARROW = /^[\s→←↑↓⇒⇐⇑⇓➜➔⟶⟵▼▶▲◀]+$/;

let ctx; const cache = new Map();
function rgba(s) { // let the browser read any color syntax, oklch() and color() included
  if (cache.has(s)) return cache.get(s);
  ctx ||= Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
  ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = '#0000'; ctx.fillStyle = s; ctx.fillRect(0, 0, 1, 1);
  const c = [...ctx.getImageData(0, 0, 1, 1).data]; cache.set(s, c); return c;
}
const drawn = (color) => rgba(color)[3] > 8;

/** Returns Map(element -> {center, bold, tone, row}) for the boxes inside `root`. Empty when `root` is not on screen. */
export function findBoxes(root) {
  const out = new Map();
  if (!root.isConnected || !root.getBoundingClientRect().width) return out;
  const shown = (el) => { const r = el.getBoundingClientRect(); return r.width >= 60 && r.height >= 24; };
  const words = (el) => el.textContent.replace(/\s+/g, ' ').trim();
  const behind = (el) => { for (let p = el.parentElement; p; p = p.parentElement) { const b = getComputedStyle(p).backgroundColor; if (rgba(b)[3] > 8) return rgba(b); } return [255, 255, 255, 255]; };
  for (const el of root.querySelectorAll(SCAN)) {
    if (el.closest(NOT_BOX) || !shown(el)) continue;
    const text = words(el); if (!text || ARROW.test(text)) continue;
    const cs = getComputedStyle(el);
    if ((el.tagName === 'A' || cs.display.startsWith('inline')) && el.getBoundingClientRect().height < 48) continue; // a chip in a line of text
    if (cs.display.startsWith('inline') && cs.display !== 'inline-flex' && cs.display !== 'inline-block' && cs.display !== 'inline-grid') continue;
    const sides = ['Top', 'Right', 'Bottom', 'Left'].filter((s) => parseFloat(cs[`border${s}Width`]) >= 0.5 && !/none|hidden/.test(cs[`border${s}Style`]) && drawn(cs[`border${s}Color`])).length;
    const ring = /(?:^|\)\s*|,\s*)0px 0px 0px (?:0\.5|1|1\.5|2)px/.test(cs.boxShadow) && drawn(cs.boxShadow.match(/^(?:[a-z-]+\([^)]*\)|\S+)/)[0]);
    let fill = false, tone = '';
    const bg = rgba(cs.backgroundColor);
    if (bg[3] > 8) {
      const b = behind(el), a = bg[3] / 255, seen = [0, 1, 2].map((i) => bg[i] * a + b[i] * (1 - a));
      fill = parseFloat(cs.borderTopLeftRadius) >= 4 && Math.max(...seen.map((v, i) => Math.abs(v - b[i]))) >= 4;
      const [r, g, bl] = seen, hi = Math.max(...seen), lo = Math.min(...seen);
      if (hi - lo >= 5) tone = hi === g && g - r >= 3 ? 'green' : hi === bl ? 'blue' : r - g < (r - bl) * 0.55 ? 'yellow' : 'red';
    }
    if (sides < 3 && !ring && !fill) continue;
    // a frame around nothing but one code block, table, picture or formula is part of that thing
    const only = el.querySelector('pre,table,img,.katex-display,canvas'); if (only && words(only) === text) continue;
    out.set(el, { ...firstLine(el), tone, row: false });
  }
  for (const [el] of [...out]) { // two wrappers drawing one box count once
    const p = [...out.keys()].find((o) => o !== el && o.contains(el) && words(o) === words(el) && !between(o, el));
    if (p) { if (!out.get(p).tone) out.get(p).tone = out.get(el).tone; out.delete(el); }
  }
  for (const [el, b] of out) {
    const k = [...out.keys()].filter((o) => o !== el && el.contains(o) && ![...out.keys()].some((m) => m !== el && m !== o && el.contains(m) && m.contains(o)));
    if (b.center && k.some((o) => o.contains(firstText(el)))) b.center = false; // that text belongs to an inner box
    if (k.length > 1) b.row = Math.abs(k[0].getBoundingClientRect().top - k[1].getBoundingClientRect().top) < 8;
  }
  return out;
}
const between = (outer, inner) => !!outer.querySelector('svg,img') && ![...outer.querySelectorAll('svg,img')].every((s) => inner.contains(s));

function firstText(el) { const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); while (w.nextNode()) if (w.currentNode.nodeValue.trim()) return w.currentNode; return null; }
function firstLine(el) { // is the first text centered, and is it bold on screen?
  const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let n;
  while ((n = w.nextNode())) {
    if (!n.nodeValue.trim()) continue;
    const r = document.createRange(); r.selectNodeContents(n); const a = r.getBoundingClientRect(), b = el.getBoundingClientRect();
    if (!a.width) continue;
    return { center: Math.abs(a.left + a.width / 2 - (b.left + b.width / 2)) < 4 && a.left - b.left > 20, bold: parseInt(getComputedStyle(n.parentElement).fontWeight, 10) >= 600 };
  }
  return { center: false, bold: false };
}

/** If `n` is a small picture without text between two boxes, returns the arrow it stands for. */
export function arrowBetween(n, boxes) {
  if (!boxes.size || n.textContent.trim()) return '';
  const r = n.getBoundingClientRect(); if (!r.width && !r.height) return '';
  const pic = n.matches('svg,img') ? n : n.querySelector('svg,img');
  if (!pic || pic.getBoundingClientRect().width > 64 || pic.getBoundingClientRect().height > 64) return '';
  const near = (dir) => { for (let s = n[dir]; s; s = s[dir]) { if (!s.textContent.trim()) continue; return boxes.has(s) ? s : [...boxes.keys()].find((b) => s.contains(b)) || null; } return null; };
  const a = near('previousElementSibling'), b = near('nextElementSibling'); if (!a || !b) return '';
  const p = a.getBoundingClientRect(), q = b.getBoundingClientRect();
  return q.top >= p.bottom - 2 ? '↓' : q.left >= p.right - 2 ? '→' : '';
}

/** Markdown for one box: an Obsidian-style callout, so the file stays readable everywhere. */
export function boxMarkdown(info, parts) {
  const meta = [info.center && 'center', info.row && 'row', info.tone].filter(Boolean).join(' ');
  let title = '';
  const first = parts[0] || '', strong = /^\*\*((?:(?!\*\*).)+)\*\*$/.exec(first);
  if ((strong || info.bold) && first.length <= 160 && !/\n|^(?:[>|#$`]|[-*] |\d+[.)] |!\[)/.test(first) && !ARROW.test(first)) { title = strong ? strong[1] : first; parts = parts.slice(1); }
  const body = parts.join('\n\n');
  return `[!box${meta ? '|' + meta : ''}]${title ? ' ' + title : ''}${body ? '\n' + (title ? '' : '\n') + body : ''}`.split('\n').map((l) => (l ? '> ' + l : '>')).join('\n');
}
