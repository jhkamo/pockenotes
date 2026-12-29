import { htmlToMarkdown } from './html2md.js';
import { siteFor, unitFrom, questionFor } from './sites.js';
export default (() => {
  const s = getSelection(); if (!s || !s.rangeCount) return null;
  const r = s.getRangeAt(0).cloneRange();
  const el = (n) => (n.nodeType === 1 ? n : n.parentElement);
  // widen the selection so that it never cuts a formula in half
  const a = el(r.startContainer).closest('[data-math], .katex-display, .katex'), b = el(r.endContainer).closest('[data-math], .katex-display, .katex');
  if (a) r.setStartBefore(a); if (b) r.setEndAfter(b);
  const scope = el(r.commonAncestorContainer); scope.dispatchEvent(new CustomEvent('pockenotes-sources', { bubbles: true })); // see sources.js
  const box = document.createElement('div');
  const pre = el(r.commonAncestorContainer).closest('pre');
  if (pre) { const p = document.createElement('pre'); p.append(r.cloneContents()); box.append(p); }
  else {
    const li = el(r.commonAncestorContainer).closest('ul,ol');
    const inner = li ? document.createElement(li.tagName) : box; inner.append(r.cloneContents()); if (inner !== box) box.append(inner);
  }
  scope.querySelectorAll('[data-pockenotes-sources]').forEach((n) => n.removeAttribute('data-pockenotes-sources'));
  const site = siteFor(location.hostname); const unit = site && unitFrom(site, el(r.startContainer));
  return { md: htmlToMarkdown(box).md, source: site ? site.name : document.title.slice(0, 40), question: unit ? questionFor(site, unit) : '' };
})();
