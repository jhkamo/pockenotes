// Small Markdown/LaTeX helper: Tab expands a snippet and jumps between empty {} slots.
export const SNIPPETS = {
  frac: '\\frac{}{}', sqrt: '\\sqrt{}', sum: '\\sum_{}^{}', int: '\\int_{}^{}', prod: '\\prod_{}^{}', lim: '\\lim_{ \\to }',
  vec: '\\vec{}', hat: '\\hat{}', bar: '\\bar{}', dot: '\\dot{}', bf: '\\mathbf{}', rm: '\\mathrm{}', cal: '\\mathcal{}', txt: '\\text{}',
  ket: '\\ket{}', bra: '\\bra{}', braket: '\\braket{}', pdv: '\\pdv{}{}', dv: '\\dv{}{}', lr: '\\left( {} \\right)', dag: '^{\\dagger}',
  pmat: '\\begin{pmatrix} {} & {} \\\\ {} & {} \\end{pmatrix}', cases: '\\begin{cases} {} \\\\ {} \\end{cases}',
  align: '$$\n\\begin{aligned}\n{} &= {} \\\\\n&= {}\n\\end{aligned}\n$$', mk: '${}$', dm: '$$\n{}\n$$', code: '```python\n{}\n```',
};
export function attachEditor(ta) {
  const put = (s, e, t) => { ta.setSelectionRange(s, e); if (!document.execCommand('insertText', false, t)) { ta.setRangeText(t, s, e, 'end'); ta.dispatchEvent(new Event('input')); } };
  ta.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Tab' || ev.isComposing || ev.metaKey || ev.ctrlKey || ev.altKey) return;
    ev.preventDefault();
    const v = ta.value, p = ta.selectionStart, q = ta.selectionEnd;
    if (ev.shiftKey) { const ls = v.lastIndexOf('\n', p - 1) + 1; const m = /^ {1,2}/.exec(v.slice(ls)); if (m) put(ls, ls + m[0].length, ''); return; }
    const w = p === q && /(?:^|[^A-Za-z\\])([A-Za-z]+)$/.exec(v.slice(Math.max(0, p - 24), p));
    if (w && Object.hasOwn(SNIPPETS, w[1])) {
      const s = p - w[1].length, t = SNIPPETS[w[1]];
      // a bare {} is only a placeholder, so select it; otherwise put the cursor inside
      put(s, p, t); const k = t.indexOf('{}');
      if (k >= 0) { const bare = !/[A-Za-z_^}]$/.test(t.slice(0, k)); if (bare) ta.setSelectionRange(s + k, s + k + 2); else ta.setSelectionRange(s + k + 1, s + k + 1); }
      return;
    }
    const near = v.slice(q, q + 400); const m = /\{\}/.exec(v[q] === '}' && v[q - 1] === '{' ? ' ' + near.slice(1) : near);
    if (m) { const at = q + m.index; const bare = !/[A-Za-z_^}]$/.test(v.slice(0, at)); ta.setSelectionRange(bare ? at : at + 1, bare ? at + 2 : at + 1); return; }
    const c = /^[^\n]*?(\}+|\$\$?|\\\))/.exec(near);
    if (c && /[\\$]/.test(v.slice(v.lastIndexOf('\n', q - 1) + 1, q))) { ta.setSelectionRange(q + c[0].length, q + c[0].length); return; }
    const ls = v.lastIndexOf('\n', p - 1) + 1;
    if (/^\s*([-*]|\d+\.)\s/.test(v.slice(ls, p))) put(ls, ls, '  '); else put(p, q, '  ');
  });
}
