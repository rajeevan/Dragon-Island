// Bundles the game into one self-contained page: dist/index.html. No internet is needed to play it.
import { build } from 'esbuild';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const at = (p) => fileURLToPath(new URL(p, import.meta.url));
const r = await build({ entryPoints: [at('src/main.js')], bundle: true, minify: true, write: false, outdir: 'out', format: 'iife', target: ['chrome90', 'safari15'], loader: { '.woff2': 'dataurl' } });
const pick = (ext) => r.outputFiles.find((f) => f.path.endsWith(ext)).text;
const html = readFileSync(at('src/index.html'), 'utf8').replace('/*CSS*/', () => pick('.css')).replace('/*JS*/', () => pick('.js').replaceAll('</script', '<\\/script'));
mkdirSync(at('dist'), { recursive: true }); writeFileSync(at('dist/index.html'), html);
// Beside the page: what makes it an app that can be installed and played offline.
const version = createHash('sha256').update(html).digest('hex').slice(0, 12);
writeFileSync(at('dist/sw.js'), readFileSync(at('src/sw.js'), 'utf8').replace('%VERSION%', version));
for (const f of ['icon-192.png', 'icon-512.png', 'icon-maskable.png', 'apple-touch-icon.png']) copyFileSync(at(`assets/${f}`), at(`dist/${f}`));
writeFileSync(at('dist/manifest.webmanifest'), JSON.stringify({ name: 'Dragon Island', short_name: 'Dragon Island', description: 'A maths adventure with a baby dragon.', start_url: './', scope: './', id: './', display: 'fullscreen', orientation: 'any', background_color: '#2fb0e0', theme_color: '#2fb0e0',
  icons: [{ src: 'icon-192.png', sizes: '192x192', type: 'image/png' }, { src: 'icon-512.png', sizes: '512x512', type: 'image/png' }, { src: 'icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }] }, null, 2));
console.log(`dist/index.html ${(html.length / 1024).toFixed(0)} KB`);
