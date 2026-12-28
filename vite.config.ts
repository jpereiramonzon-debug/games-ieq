import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { EXCLUDE, INCLUDE, transform } from './scripts/i18n/core.mjs';
import { defineConfig, type Plugin } from 'vite';

/** Lists every file under dir (paths relative to it, with forward slashes). */
function walk(dir: string, root = dir): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p, root) : [relative(root, p).split(sep).join('/')];
  });
}

/**
 * Builds /sw.js from sw/sw.js with the list of files to keep offline: the
 * built app plus everything in public/ (the music is downloaded by the page, and
 * the 3D art of the Arena is kept as each fighter is played: it is big).
 */
function offline(): Plugin {
  let publicDir = 'public';
  return {
    name: 'games-ieq-offline',
    apply: 'build',
    configResolved(c) {
      publicDir = c.publicDir;
    },
    generateBundle(_, bundle) {
      const hash = createHash('sha256');
      const pub = walk(publicDir).filter((f) => !f.startsWith('music/') && (!f.startsWith('media/') || f === 'media/imagens/abertura-final.webp' || f === 'media/imagens/titulo-loop.webp' || f.startsWith('media/guardiao-3d/') || (f.startsWith('media/arena/') && !f.startsWith('media/arena/hd/'))) && !f.endsWith('.md') && !f.startsWith('.'));
      for (const f of pub) hash.update(f).update(readFileSync(join(publicDir, f)));
      const built = Object.keys(bundle).filter((f) => !f.endsWith('.map'));
      for (const f of built) {
        const item = bundle[f];
        hash.update(f).update(item.type === 'chunk' ? item.code : item.source);
      }
      const files = ['/', ...[...built, ...pub].map((f) => `/${f}`)];
      const version = hash.digest('hex').slice(0, 12);
      const src = readFileSync('sw/sw.js', 'utf8')
        .replace('self.__VERSION__', JSON.stringify(version))
        .replace('self.__FILES__', JSON.stringify(files));
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: src });
    },
  };
}

/** Game texts in English and Spanish: see scripts/i18n/core.mjs and src/i18n/tx.ts. */
function translations(): Plugin {
  const load = () => ({
    en: JSON.parse(readFileSync('src/locales/en.json', 'utf8')) as Record<string, string>,
    es: JSON.parse(readFileSync('src/locales/es.json', 'utf8')) as Record<string, string>,
  });
  let dicts = load();
  return {
    name: 'games-ieq-translations',
    enforce: 'pre',
    configureServer(server) {
      server.watcher.add(['src/locales/en.json', 'src/locales/es.json']);
      server.watcher.on('change', (f) => {
        if (f.includes('/locales/')) {
          dicts = load();
          server.moduleGraph.invalidateAll();
          server.ws.send({ type: 'full-reload' });
        }
      });
    },
    transform(code, id) {
      const file = id.split('?')[0];
      if (!/\.(tsx?|jsx?)$/.test(file) || !INCLUDE.test(file) || EXCLUDE.test(file)) return null;
      const out = transform(code, file, dicts, '/src/i18n/tx.ts');
      return out ? { code: out, map: null } : null;
    },
  };
}

export default defineConfig({
  plugins: [translations(), react(), tailwindcss(), offline()],
});
