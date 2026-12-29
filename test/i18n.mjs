// Every language must have every key, with the same {placeholders} and tags; every key used in the code must exist.
import { readFileSync, readdirSync } from 'node:fs';
import { DICT, LANGS, LOCALE } from '../src/i18n.js';
let bad = 0; const fail = (m) => { bad++; console.log('FAIL', m); };
const marks = (s) => [...s.matchAll(/\{\w+\}|<\/?b>/g)].map((m) => m[0]).sort().join();
for (const l of Object.keys(LANGS)) {
  if (!LOCALE[l]) fail(`${l}: no locale`);
  for (const k of Object.keys(DICT.en)) { if (!DICT[l][k]) fail(`${l}.${k} missing`); else if (marks(DICT[l][k]) !== marks(DICT.en[k])) fail(`${l}.${k} placeholders differ`); }
  for (const k of Object.keys(DICT[l])) if (!(k in DICT.en)) fail(`${l}.${k} is not in English`);
}
const src = readdirSync('src').filter((f) => f !== 'i18n.js').map((f) => readFileSync('src/' + f, 'utf8')).join('\n') + readFileSync('static/app.html', 'utf8');
const used = new Set([...src.matchAll(/\b(?:t|tr)\('(\w+)'/g), ...src.matchAll(/data-(?:t|tip|aria)="(\w+)"/g)].map((m) => m[1]));
for (const m of src.matchAll(/\bt\(([^()]*\?[^()]*)\)/g)) for (const k of m[1].matchAll(/'(\w+)'/g)) used.add(k[1]);
for (const k of used) if (!(k in DICT.en)) fail(`${k} is used but not defined`);
for (const k of Object.keys(DICT.en)) if (!used.has(k) && !src.includes(`'${k}'`)) fail(`${k} is never used`);
console.log(bad ? `${bad} problem(s)` : `PASS ${Object.keys(DICT.en).length} texts in ${Object.keys(LANGS).length} languages`); process.exit(bad ? 1 : 0);
