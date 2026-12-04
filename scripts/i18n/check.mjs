/** Transforms every file with the current dictionaries and checks the result still parses. */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import ts from 'typescript';
import { transform, INCLUDE, EXCLUDE } from './core.mjs';
const d = { en: JSON.parse(readFileSync('src/locales/en.json', 'utf8')), es: JSON.parse(readFileSync('src/locales/es.json', 'utf8')) };
const walk = (p) => readdirSync(p).flatMap((f) => (statSync(`${p}/${f}`).isDirectory() ? walk(`${p}/${f}`) : [`${p}/${f}`]));
let n = 0;
let bad = 0;
for (const f of walk('src').filter((f) => /\.tsx?$/.test(f) && INCLUDE.test('/' + f) && !EXCLUDE.test(f))) {
  const out = transform(readFileSync(f, 'utf8'), f, d, '/t');
  if (!out) continue;
  n++;
  const sf = ts.createSourceFile(f, out, ts.ScriptTarget.Latest, true, f.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  for (const e of sf.parseDiagnostics) {
    bad++;
    console.log('BAD', f, e.messageText);
  }
}
console.log(`${n} files translated, ${bad} errors`);
process.exit(bad ? 1 : 0);
