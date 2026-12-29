import MarkdownIt from 'markdown-it';
import cjk from 'markdown-it-cjk-friendly';
import katex from 'katex';
import hljs from 'highlight.js/lib/common';
import matlab from 'highlight.js/lib/languages/matlab';
import julia from 'highlight.js/lib/languages/julia';
import fortran from 'highlight.js/lib/languages/fortran';
import latex from 'highlight.js/lib/languages/latex';
hljs.registerLanguage('matlab', matlab); hljs.registerLanguage('julia', julia);
hljs.registerLanguage('fortran', fortran); hljs.registerLanguage('latex', latex);

const MACROS = {
  '\\dv': '\\frac{\\mathrm{d} #1}{\\mathrm{d} #2}', '\\pdv': '\\frac{\\partial #1}{\\partial #2}',
  '\\abs': '\\left|#1\\right|', '\\norm': '\\left\\|#1\\right\\|', '\\expval': '\\left\\langle #1 \\right\\rangle',
  '\\comm': '\\left[#1, #2\\right]', '\\mathbbm': '\\mathbb{#1}', '\\Tr': '\\operatorname{Tr}', '\\tr': '\\operatorname{tr}',
};
const escHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function renderTex(tex, display) {
  const src = tex.trim().replace(/\\label\{[^}]*\}/g, '').replace(/\{multline(\*?)\}/g, '{gather$1}').replace(/\{eqnarray(\*?)\}/g, '{align$1}');
  if (/\\begin\{(align|gather|equation|alignat)/.test(src)) display = true;
  try {
    return katex.renderToString(src, { displayMode: display, throwOnError: true, strict: 'ignore', trust: false, macros: { ...MACROS }, output: 'htmlAndMathml' });
  } catch (e) {
    return `<code class="tex-error" title="${escHtml(String(e.message || e))}">${escHtml(tex.trim())}</code>`;
  }
}

function mathPlugin(md) {
  // block: $$ … $$, \[ … \], \begin{align} … \end{align}
  md.block.ruler.before('fence', 'math_block', (state, startLine, endLine, silent) => {
    if (state.sCount[startLine] - state.blkIndent >= 4) return false;
    const lineText = (l) => state.src.slice(state.bMarks[l] + state.tShift[l], state.eMarks[l]);
    const first = lineText(startLine);
    let close, body0;
    const env = /^\\begin\{((?:align|gather|equation|multline|eqnarray|alignat)\*?)\}/.exec(first);
    if (first.startsWith('$$')) { close = '$$'; body0 = first.slice(2); }
    else if (first.startsWith('\\[')) { close = '\\]'; body0 = first.slice(2); }
    else if (env) { close = `\\end{${env[1]}}`; body0 = first; }
    else return false;
    const parts = []; let line = startLine, cur = body0, done = false;
    for (;;) {
      const k = cur.indexOf(close);
      if (k >= 0) {
        if (cur.slice(k + close.length).trim().replace(/^[.,;]$/, '')) return false; // text follows: leave it to the inline rule
        parts.push(env ? cur.slice(0, k + close.length) : cur.slice(0, k)); done = true; break;
      }
      parts.push(cur); line++;
      if (line >= endLine) break;
      cur = lineText(line);
    }
    if (!done || !parts.join('').trim()) return false;
    if (silent) return true;
    const t = state.push('math_block', 'math', 0);
    t.block = true; t.content = parts.join('\n'); t.map = [startLine, line + 1];
    state.line = line + 1;
    return true;
  }, { alt: ['paragraph', 'reference', 'blockquote', 'list'] });

  // inline: \( … \), \[ … \], $$ … $$, $ … $
  md.inline.ruler.before('escape', 'math_inline', (state, silent) => {
    const s = state.src, p = state.pos;
    const push = (content, len, display) => {
      if (!silent) { const t = state.push('math_inline', 'math', 0); t.content = content; t.meta = { display }; }
      state.pos = p + len; return true;
    };
    if (s[p] === '\\' && (s[p + 1] === '(' || s[p + 1] === '[')) {
      const close = s[p + 1] === '(' ? '\\)' : '\\]';
      const e = s.indexOf(close, p + 2);
      if (e < 0 || e >= state.posMax + 1) return false;
      const c = s.slice(p + 2, e);
      if (!c.trim() || (s[p + 1] === '[' && s[e + 2] === '(')) return false;
      return push(c, e + 2 - p, s[p + 1] === '[');
    }
    if (s[p] !== '$') return false;
    if (s[p + 1] === '$') {
      const e = s.indexOf('$$', p + 2);
      if (e > p + 2 && s.slice(p + 2, e).trim()) return push(s.slice(p + 2, e), e + 2 - p, true);
      return false;
    }
    let e = p + 1;
    while (e < state.posMax && s[e] !== '$') e += s[e] === '\\' ? 2 : 1;
    if (e >= state.posMax || s[e] !== '$') return false;
    const c = s.slice(p + 1, e);
    if (!c.trim()) return false;
    const spaced = /^\s|\s$/.test(c);
    if ((spaced || /\d/.test(s[e + 1] || '')) && !/[\\^_=]/.test(c)) return false; // money, such as "$5 … $10"
    return push(c, e + 1 - p, false);
  });
  md.renderer.rules.math_block = (t, i) => `<div class="math">${renderTex(t[i].content, true)}</div>\n`;
  md.renderer.rules.math_inline = (t, i) => renderTex(t[i].content, t[i].meta.display);
}

function smallHtml(md) { // allow a few harmless tags; all other HTML stays plain text
  md.inline.ruler.after('escape', 'small_html_tag', (state, silent) => {
    if (state.src[state.pos] !== '<') return false;
    const m = /^<(\/?)(br|sub|sup|kbd|mark|u)\s*(\/?)>/i.exec(state.src.slice(state.pos, state.pos + 12));
    if (!m) return false;
    if (!silent) { const t = state.push('html_inline', '', 0); t.content = `<${m[1]}${m[2].toLowerCase()}>`; }
    state.pos += m[0].length; return true;
  });
}

function taskLists(md) {
  md.core.ruler.after('inline', 'tasks', (state) => {
    const T = state.tokens;
    for (let i = 2; i < T.length; i++) {
      if (T[i].type !== 'inline' || T[i - 1].type !== 'paragraph_open' || T[i - 2].type !== 'list_item_open') continue;
      const m = /^\[([ xX])\]\s+/.exec(T[i].content);
      const c = T[i].children[0];
      if (!m || !c || c.type !== 'text') continue;
      c.content = c.content.replace(/^\[[ xX]\]\s*/, '');
      const box = new state.Token('html_inline', '', 0);
      box.content = `<input type="checkbox" disabled${m[1] === ' ' ? '' : ' checked'}> `;
      T[i].children.unshift(box);
      T[i - 2].attrJoin('class', 'task');
    }
  });
}

// Callouts as in Obsidian and GitHub: "> [!note] Title". "[!box|center row green]" is a box saved from a page.
function callouts(md) {
  md.core.ruler.after('block', 'callouts', (state) => {
    const T = state.tokens;
    for (let i = 0; i + 2 < T.length; i++) {
      if (T[i].type !== 'blockquote_open' || T[i + 1].type !== 'paragraph_open') continue;
      const m = /^\[!([\w-]+)(?:\|([\w -]*))?\][+-]?[ \t]*([^\n]*)(?:\n([\s\S]*))?$/.exec(T[i + 2].content); if (!m) continue;
      const type = m[1].toLowerCase(), title = m[3].trim() || (type === 'box' ? '' : type[0].toUpperCase() + type.slice(1)), rest = m[4] || '';
      T[i].tag = 'div'; T[i].attrSet('class', ['callout', type === 'box' ? 'box' : 'note', ...(m[2] || '').split(/\s+/).filter((x) => /^(center|row|green|red|yellow|blue)$/.test(x))].join(' '));
      for (let j = i + 1, d = 1; j < T.length; j++) { d += T[j].type === 'blockquote_open' ? 1 : T[j].type === 'blockquote_close' ? -1 : 0; if (!d) { T[j].tag = 'div'; break; } }
      const para = (cls, content) => { const o = new state.Token('paragraph_open', 'p', 1), n = new state.Token('inline', '', 0), c = new state.Token('paragraph_close', 'p', -1); if (cls) o.attrSet('class', cls); o.map = n.map = T[i + 1].map; n.content = content; n.children = []; o.block = c.block = true; n.level = T[i + 2].level; return [o, n, c]; };
      T.splice(i + 1, 3, ...(title ? para('callout-title', title) : []), ...(rest ? para('', rest) : []));
    }
    for (let i = 1; i < T.length; i++) if (T[i].type === 'inline' && T[i - 1].type === 'paragraph_open' && /^[→←↑↓⇒⇓\s]+$/.test(T[i].content)) T[i - 1].attrJoin('class', 'arrow');
  });
}

export const md = new MarkdownIt({ html: false, linkify: true, breaks: false, typographer: false })
  .use(cjk).use(mathPlugin).use(smallHtml).use(taskLists).use(callouts);
md.linkify.set({ fuzzyLink: false, fuzzyEmail: false });
md.validateLink = (u) => !/^(javascript|vbscript|file|data):/i.test(u.trim()) || /^data:image\/(png|jpe?g|gif|webp|svg\+xml)[;,]/i.test(u.trim());
md.renderer.rules.image = (t, i, o, e, self) => { // pictures only ever go into <img>, where nothing inside them can run
  const src = t[i].attrGet('src') || '', alt = escHtml(self.renderInlineAsText(t[i].children || [], o, e)), ref = /^pocket:([a-z0-9]+\.\w+)$/.exec(src);
  return ref ? `<img class="pic" data-asset="${ref[1]}" alt="${alt}">` : `<img src="${escHtml(src)}" alt="${alt}">`;
};
md.renderer.rules.link_open = (t, i, o, e, self) => { if (/^(data|pocket):/i.test(t[i].attrGet('href') || '')) t[i].attrSet('href', '#'); t[i].attrSet('target', '_blank'); t[i].attrSet('rel', 'noopener noreferrer'); return self.renderToken(t, i, o); };
md.renderer.rules.table_open = () => '<div class="table"><table>\n';
md.renderer.rules.table_close = () => '</table></div>\n';
const code = (content, info) => {
  const lang = (info || '').trim().split(/\s+/)[0].toLowerCase();
  const body = content.replace(/\n$/, '');
  if (/^(math|latex-math|katex)$/.test(lang)) return `<div class="math">${renderTex(body, true)}</div>\n`;
  let h; try { h = lang && hljs.getLanguage(lang) ? hljs.highlight(body, { language: lang, ignoreIllegals: true }).value : escHtml(body); } catch { h = escHtml(body); }
  return `<figure class="code"><figcaption><span>${escHtml(lang)}</span><button type="button" class="copy-code">Copy</button></figcaption><pre><code>${h}</code></pre></figure>\n`;
};
md.renderer.rules.fence = (t, i) => code(t[i].content, t[i].info);
md.renderer.rules.code_block = (t, i) => code(t[i].content, '');

// Stops a | inside a formula, such as $|ψ⟩$, from splitting a table cell. Keeps the number of lines.
export function protectTables(src) {
  const L = src.split('\n');
  let inFence = null;
  for (let i = 0; i < L.length; i++) {
    const f = /^\s*(`{3,}|~{3,})/.exec(L[i]);
    if (f) { if (!inFence) inFence = f[1]; else if (f[1][0] === inFence[0] && f[1].length >= inFence.length) inFence = null; continue; }
    if (inFence || i === 0 || !/^[\s>]*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)+\|?\s*$/.test(L[i]) || !L[i - 1].includes('|')) continue;
    for (let j = i - 1; j < L.length && (j <= i || (L[j].includes('|') && L[j].trim())); j++) {
      if (j === i) continue;
      const fix = (t) => t.replace(/(?<!\\)\|/g, '\\vert ');
      L[j] = L[j]
        .replace(/(?<!\\)\$((?:\\.|[^$\\])+)\$/g, (m, t) => (t.includes('|') && (/[\\^_{}=]/.test(t) || /^\|.*\|$/.test(t)) ? '$' + fix(t) + '$' : m))
        .replace(/\\\((.+?)\\\)/g, (m, t) => '\\(' + fix(t) + '\\)');
    }
  }
  return L.join('\n');
}

/** Renders block by block. Each block knows its source lines, so it can be edited in place. */
export function renderBlocks(src) {
  const env = {};
  const T = md.parse(protectTables(src), env);
  const out = [];
  for (let i = 0; i < T.length;) {
    let j = i, d = 0;
    do { d += T[j].nesting; j++; } while (d > 0 && j < T.length);
    const group = T.slice(i, j), m = group[0].map || [0, 0];
    out.push({ a: m[0], b: m[1], html: md.renderer.render(group, md.options, env) });
    i = j;
  }
  return out;
}
export const renderHtml = (src) => renderBlocks(src).map((b) => b.html).join('');
