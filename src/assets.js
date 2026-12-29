// Pictures inside notes. A note's Markdown only holds a short reference, ![alt](pocket:<id>), and the picture is stored once.
// On disk the same reference becomes a relative link to a file in the _files folder.
import { hash } from './db.js';

export const REF = /pocket:([a-z0-9]+\.(?:svg|png|jpg|gif|webp))/g;
const EXT = { 'image/svg+xml': 'svg', 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp' };
const TYPE = Object.fromEntries(Object.entries(EXT).map(([a, b]) => [b, a]));
const b64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const cleanSvg = (s) => s.replace(/<script[\s\S]*?(?:<\/script\s*>|\/>)/gi, '').replace(/\son\w+\s*=\s*(?:"[^"]*"|'[^']*')/gi, '').replace(/((?:xlink:)?href\s*=\s*["'])\s*javascript:[^"']*/gi, '$1');
const plain = (s) => s.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, '&');

export function fromDataUrl(url) {
  const m = /^data:(image\/[\w.+-]+)((?:;[^,;]*)*),([\s\S]*)$/.exec(url); const ext = m && EXT[m[1].toLowerCase()]; if (!ext) return null;
  const isB64 = /;base64/i.test(m[2]);
  try {
    if (ext === 'svg') {
      const text = cleanSvg(isB64 ? new TextDecoder().decode(b64(decodeURIComponent(m[3]))) : decodeURIComponent(m[3]));
      return /<svg[\s>]/i.test(text) ? { id: hash(text) + '.svg', text } : null;
    }
    const data = isB64 ? decodeURIComponent(m[3]) : btoa(unescape(m[3])); b64(data.slice(0, 64));
    return { id: `${hash(data)}.${ext}`, data };
  } catch { return null; }
}
export const labels = (a) => (a.text ? [...new Set([...a.text.replace(/<style[\s\S]*?<\/style>/gi, '').matchAll(/>([^<>]+)</g)].map((m) => plain(m[1]).trim()).filter(Boolean))].join(', ').slice(0, 160).replace(/[[\]\\|*_`$<>]/g, ' ') : '');

/** Moves every picture written into the Markdown as a data: address out to assets. */
export function extract(md) {
  const assets = [];
  if (md.includes('](data:image/')) md = md.replace(/!\[([^\]\n]*)\]\((data:image\/[^)\s]+)\)/g, (all, alt, u) => {
    const a = fromDataUrl(u); if (!a) return all; assets.push(a); return `![${alt.trim() || labels(a)}](pocket:${a.id})`;
  });
  return { md, assets };
}
export const refs = (md) => [...new Set([...md.matchAll(REF)].map((m) => m[1]))];
export const toUrl = (a) => (a.text ? 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(a.text) : `data:${TYPE[a.id.split('.').pop()]};base64,${a.data}`);

/** A drawing made for a dark page has light text, and the other way round. Says which background it needs. */
export function needs(a) {
  if (!a.text) return '';
  const root = /<svg[^>]*>/i.exec(a.text)?.[0] || ''; if (/background(?:-color)?\s*:/.test(root)) return '';
  const c = /(?:^|[;"'\s])color\s*[:=]\s*["']?\s*(rgba?\([^)]*\)|#[0-9a-f]{3,8})/i.exec(root)?.[1]; if (!c) return '';
  const v = c[0] === '#' ? (c.length < 6 ? [1, 2, 3].map((i) => parseInt(c[i] + c[i], 16)) : [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16))) : c.match(/[\d.]+/g).slice(0, 3).map(Number);
  return v.reduce((x, y) => x + y, 0) / 3 > 140 ? 'dark' : 'light';
}
export function toFile(a) { // give the file its background, because other apps do not know which one it needs
  if (!a.text) return new Blob([b64(a.data)]);
  const n = needs(a); if (!n) return new Blob([a.text]);
  const bg = `background:${n === 'dark' ? '#171b1a' : '#ffffff'}`;
  return new Blob([a.text.replace(/<svg[^>]*>/i, (r) => (/\sstyle="/.test(r) ? r.replace(/\sstyle="/, ` style="${bg};`) : r.replace(/<svg/i, `<svg style="${bg}"`)))]);
}
export async function fromFile(id, file) {
  if (id.endsWith('.svg')) return { id, text: cleanSvg(await file.text()) };
  const u = new Uint8Array(await file.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192));
  return { id, data: btoa(s) };
}
