// When was this answer given? Each site keeps that somewhere else. Returns epoch milliseconds, or null when it is not known.
import { gist, validTime } from './text.js';

const seen = new WeakMap(); // answer element -> when it was first seen being written
/** Notes the time of answers written while the page is open, for sites that do not tell the time of an answer. */
export function watchAnswers(site) {
  let el = null, len = 0, grew = 0;
  setInterval(() => {
    let last = null; for (const s of site.units) { const all = document.querySelectorAll(s); if (all.length) { last = all[all.length - 1]; break; } }
    if (!last) return;
    const n = last.textContent.length;
    if (last !== el) { el = last; len = n; grew = 0; return; }
    if (n > len && ++grew >= 2 && !seen.has(last)) seen.set(last, Date.now()); // an old answer appears at once; a new one keeps growing
    len = n;
  }, 1000);
}

function fromChatGPT(unit) { // answered at once by sources.js, from the page's own message list
  unit.dispatchEvent(new CustomEvent('pockenotes-time', { bubbles: true }));
  const t = Number(unit.getAttribute('data-pockenotes-time')); unit.removeAttribute('data-pockenotes-time'); return validTime(t);
}

let orgs = null; const chats = new Map();
const json = async (path) => { const r = await fetch(path, { credentials: 'include', signal: AbortSignal.timeout(4000) }); if (!r.ok) throw new Error(r.status); return r.json(); };
async function claudeChat(id) { // the same request claude.ai makes to show the conversation; kept for a minute
  const c = chats.get(id); if (c && Date.now() - c.at < 6e4) return c.list;
  orgs ||= (await json('/api/organizations')).filter((o) => !Array.isArray(o.capabilities) || o.capabilities.includes('chat')).map((o) => o.uuid);
  for (const o of orgs) {
    try { const list = (await json(`/api/organizations/${o}/chat_conversations/${id}?tree=True&rendering_mode=messages`)).chat_messages || []; chats.set(id, { at: Date.now(), list }); return list; } catch {}
  }
  return [];
}
async function fromClaude(md) {
  const id = /\/chat\/([0-9a-f-]{36})/i.exec(location.pathname)?.[1]; if (!id) return null;
  const want = gist(md, 400); if (want.length < 2) return null;
  const same = (a, b) => { const n = Math.min(a.length, b.length); let i = 0; while (i < n && a[i] === b[i]) i++; return i; };
  let best = null, score = 0;
  for (const m of await claudeChat(id)) {
    if (m.sender !== 'assistant') continue;
    const parts = (Array.isArray(m.content) ? m.content : []).filter((b) => b?.type === 'text' && b.text).map((b) => b.text), text = gist(parts.join('\n') || m.text || '', 400), s = same(text, want);
    if (s > score && s >= Math.min(40, want.length)) { score = s; best = m; }
  }
  return best && validTime(Date.parse(best.created_at));
}

export async function answeredAt(site, unit, md) {
  let t = null;
  try { t = site.id === 'chatgpt' ? fromChatGPT(unit) : site.id === 'claude' ? await fromClaude(md) : null; } catch {}
  if (t) return t;
  for (let e = unit; e; e = e.parentElement) if (seen.has(e)) return seen.get(e);
  const inner = [...unit.querySelectorAll('*')].find((e) => seen.has(e)); return inner ? seen.get(inner) : null;
}
