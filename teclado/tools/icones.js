// Gera os PNG a partir de icons/icon.svg. Uso: node tools/icones.js (precisa do Playwright)
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
(async () => {
  const dir = path.join(__dirname, '..', 'icons'); const svg = fs.readFileSync(path.join(dir, 'icon.svg'), 'utf8');
  const square = svg.replace(' rx="96"', '');                                   // iOS e Android recortam sozinhos
  const mask = square.replace('<g id="art">', '<g transform="translate(64 64) scale(.75)">'); // área segura
  const b = await chromium.launch();
  for (const [name, size, src] of [['icon-180', 180, square], ['icon-192', 192, svg], ['icon-512', 512, svg], ['icon-maskable-512', 512, mask]]) {
    const p = await b.newPage({ viewport: { width: size, height: size } });
    await p.setContent('<style>body{margin:0}svg{display:block;width:100vw;height:100vh}</style>' + src);
    await p.screenshot({ path: path.join(dir, name + '.png'), omitBackground: true }); await p.close();
  }
  await b.close();
})();
