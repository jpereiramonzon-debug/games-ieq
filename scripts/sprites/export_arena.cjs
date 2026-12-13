/**
 * Exports the Arena fighters' pixel-art spritesheets (drawn by src/games/arena/px) as PNG files in
 * art/arena-sprites/<id>.png, one row per animation, with their frame data in <id>.json. The game
 * draws the same sheets at runtime, so these files are the art reference, not a game asset.
 * Needs the dev server running: npx vite --port 3001, then node scripts/sprites/export_arena.cjs
 */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..', '..');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  await p.addInitScript(() => sessionStorage.setItem('gp-skip-intro', '1'));
  await p.goto('http://localhost:3001/');
  const out = await p.evaluate(async () => {
    const M = await import('/src/games/arena/px/sheet.ts');
    const { ART } = await import('/src/games/arena/px/specs.ts');
    const res = {};
    for (const id of Object.keys(ART)) {
      const { canvas, meta } = M.renderSheet(id);
      res[id] = { png: canvas.toDataURL('image/png'), meta };
    }
    return res;
  });
  const dir = path.join(root, 'art/arena-sprites');
  fs.mkdirSync(dir, { recursive: true });
  for (const [id, { png, meta }] of Object.entries(out)) {
    fs.writeFileSync(path.join(dir, `${id}.png`), Buffer.from(png.split(',')[1], 'base64'));
    fs.writeFileSync(path.join(dir, `${id}.json`), JSON.stringify(meta, null, 2) + '\n');
  }
  console.log('exported', Object.keys(out).length, 'sheets');
  await b.close();
})();
