// Collects the license text of every package that ends up in the built extension.
import { build } from 'esbuild'; import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
const r = await build({ entryPoints: ['src/app.js'], bundle: true, write: false, metafile: true, logLevel: 'error' });
const pk = new Set(Object.keys(r.metafile.inputs).map((f) => /node_modules\/((?:@[^/]+\/)?[^/]+)\//.exec(f)?.[1]).filter(Boolean));
let out = 'pockénotes includes the following open-source packages.\n';
for (const n of [...pk].sort()) {
  const d = `node_modules/${n}`, m = JSON.parse(readFileSync(`${d}/package.json`)), f = readdirSync(d).find((x) => /^licen[sc]e/i.test(x));
  if (!f) throw new Error(`${n}: no license file`); out += `\n${'='.repeat(70)}\n${n} ${m.version} (${m.license})\n${'='.repeat(70)}\n${readFileSync(`${d}/${f}`, 'utf8').trim()}\n`; console.log(n, m.version, m.license);
}
writeFileSync(process.argv[2], out);
