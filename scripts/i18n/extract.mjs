/** Lists the translatable texts per game: node scripts/i18n/extract.mjs [game] > out.json */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { findStrings, INCLUDE, EXCLUDE } from './core.mjs';

const walk = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
const only = process.argv[2];
const files = walk('src').filter((f) => /\.(tsx?|jsx?)$/.test(f) && INCLUDE.test('/' + f) && !EXCLUDE.test(f) && (!only || f.includes(only)));
const seen = new Map();
for (const f of files) for (const s of findStrings(readFileSync(f, 'utf8'), f)) if (!seen.has(s.key)) seen.set(s.key, f);
console.log(JSON.stringify(Object.fromEntries(seen), null, 1));
