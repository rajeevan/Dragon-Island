// Makes the app icons in assets/ from tools/icon.js. Needs Playwright with Chromium; run it only when the dragon changes: node tools/icons.mjs
import { build } from 'esbuild';
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const at = (p) => new URL(p, import.meta.url), require = createRequire(import.meta.url);
let playwright; try { playwright = require('playwright'); } catch { playwright = createRequire('/opt/node22/lib/node_modules/')('playwright'); }
const js = (await build({ entryPoints: [at('icon.js').pathname], bundle: true, write: false, format: 'iife' })).outputFiles[0].text;
const browser = await playwright.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), page = await browser.newPage({ viewport: { width: 512, height: 512 } });
await page.setContent(`<body style="margin:0"><canvas id="view" width="512" height="512"></canvas><script>${js.replaceAll('</script', '<\\/script')}</script>`); await page.waitForFunction('window.ready');
for (const [name, size, zoom] of [['icon-512.png', 512, 1], ['icon-192.png', 192, 1], ['icon-maskable.png', 512, 0.78], ['apple-touch-icon.png', 180, 1]]) {
  const url = await page.evaluate((z) => window.shoot(z), zoom), small = await page.evaluate(async ([u, s]) => { const i = new Image(); i.src = u; await i.decode(); const c = document.createElement('canvas'); c.width = c.height = s; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, s, s); return c.toDataURL('image/png'); }, [url, size]);
  writeFileSync(at(`../assets/${name}`), Buffer.from(small.split(',')[1], 'base64'));
}
await browser.close(); console.log('assets/: icons made');
