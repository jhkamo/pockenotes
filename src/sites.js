// How to find one answer, and the question before it, on each site.
// If a site changes its page and the button stops appearing, this is the file to fix. Newest rules come first.
export const SITES = [
  {
    id: 'chatgpt', name: 'ChatGPT', host: /(^|\.)(chatgpt\.com|chat\.openai\.com)$/,
    units: [
      '[data-chatgpt-search-message-ids]:has([data-markdown-text-style="assistant-message"])',
      '[data-markdown-text-style="assistant-message"]',
      '[data-message-author-role="assistant"]',
    ],
    body: '[data-markdown-text-style="assistant-message"], .markdown',
    user: '[data-user-message-bubble], [data-message-author-role="user"] .whitespace-pre-wrap, [data-content-search-unit-key$=":user"]:not(:has([data-user-message-bubble])), [data-chatgpt-search-unit-key$=":user"]:not(:has([data-user-message-bubble]))',
  },
  {
    id: 'claude', name: 'Claude', host: /(^|\.)claude\.ai$/,
    units: ['[data-testid="assistant-message"]', '[data-cds="AssistantMessage"]', '.font-claude-response:not(.font-claude-response .font-claude-response)', '[data-is-streaming]'],
    body: '.standard-markdown, .progressive-markdown',
    user: '[data-testid="user-message"]',
  },
  {
    id: 'gemini', name: 'Gemini', host: /(^|\.)gemini\.google\.com$/,
    units: ['model-response'],
    body: '.markdown-main-panel, message-content .markdown',
    user: 'user-query .query-text, user-query .query-content',
  },
  {
    id: 'perplexity', name: 'Perplexity', host: /(^|\.)perplexity\.ai$/,
    units: ['.prose.inline', '.prose[data-renderer="lm"]', '[id^="markdown-content-"]'],
    body: null,
    user: '[class*="group/user-bubble"] [data-renderer="lm"], h1 .select-text, span.select-text',
  },
  {
    id: 'grok', name: 'Grok', host: /(^|\.)grok\.com$/,
    units: ['[id^="response-"]:has(.response-content-markdown):not(.items-end)', '.response-content-markdown'],
    body: '.response-content-markdown',
    user: '.items-end .response-content-markdown, .items-end .whitespace-pre-wrap',
  },
  {
    id: 'deepseek', name: 'DeepSeek', host: /(^|\.)chat\.deepseek\.com$/,
    units: ['.ds-message:has(.ds-markdown)', '.ds-markdown'],
    body: '.ds-markdown',
    user: '.ds-message:not(:has(.ds-markdown))',
  },
];

// Thinking and tool logs are not part of the answer.
const NOT_ANSWER = '[data-cds="TurnStatus"], model-thoughts, .ds-think-content, [data-testid*="thinking"]';

export const siteFor = (hostname) => SITES.find((s) => s.host.test(hostname)) || null;

export function unitFrom(site, el) {
  if (!el || !el.closest) return null;
  for (const sel of site.units) {
    const u = el.closest(sel);
    if (u) {
      if (site.id === 'perplexity' && u.closest('[class*="group/user-bubble"]')) return null;
      return u;
    }
  }
  return null;
}

export function bodiesOf(site, unit) {
  if (!site.body) return [unit];
  if (unit.matches(site.body)) return [unit];
  const all = [...unit.querySelectorAll(site.body)].filter((b) => !b.closest(NOT_ANSWER));
  const top = all.filter((b) => !all.some((o) => o !== b && o.contains(b)));
  return top.length ? top : [unit];
}

/** The site's own name for this answer, so that saving it again updates the same note. */
export function idOf(unit) {
  const s = '[data-message-id],[data-chatgpt-selection-message-id],[data-chatgpt-search-message-ids]', n = unit.matches(s) ? unit : unit.querySelector(s) || unit.closest(s);
  return n ? n.getAttribute('data-message-id') || n.getAttribute('data-chatgpt-selection-message-id') || n.getAttribute('data-chatgpt-search-message-ids').trim().split(/\s+/).pop() : '';
}

export function questionFor(site, unit) {
  const users = [...document.querySelectorAll(site.user)];
  let last = null;
  for (const u of users) {
    if (u.compareDocumentPosition(unit) & Node.DOCUMENT_POSITION_FOLLOWING && !u.contains(unit)) last = u;
  }
  if (!last) return '';
  const c = last.cloneNode(true);
  c.querySelectorAll('.cdk-visually-hidden, .sr-only, button, svg, style, script').forEach((n) => n.remove());
  c.querySelectorAll('p, br, li, div').forEach((n) => n.append('\n'));
  return c.textContent.replace(/[ \t\u00a0]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim();
}
