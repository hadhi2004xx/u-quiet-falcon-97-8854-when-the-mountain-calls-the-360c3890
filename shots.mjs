// Capture the four entry screenshots from the real game in headless Chrome.
// Needs the playwright package installed next to this file (node_modules):
//   npm install playwright && npx playwright install chromium
// then: node shots.mjs
// If playwright is absent, Node stops at the static import below with a
// clear "Cannot find package 'playwright'" error; nothing else runs.
// Serves game/ itself on an ephemeral port; writes screenshots/*.jpg (1280x800).

import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const root = join(here, 'game');
const types = { '.html': 'text/html', '.js': 'text/javascript' };
const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? '/', 'http://localhost');
    let path = decodeURIComponent(url.pathname);
    if (path === '/') path = '/index.html';
    const file = normalize(join(root, path));
    if (!file.startsWith(root)) { res.writeHead(403).end(); return; }
    res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' });
    res.end(await readFile(file));
  } catch { res.writeHead(404).end(); }
});
await new Promise((resolve) => server.listen(0, resolve));
const port = server.address().port;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
page.on('pageerror', (err) => errors.push(String(err)));
const shots = JSON.parse(await readFile(join(here, 'shots.json'), 'utf8'));
for (const shot of shots) {
  await page.goto(`http://localhost:${port}/${shot.query}`);
  await page.waitForTimeout(350);
  const canvas = await page.$('#game');
  await canvas.screenshot({ path: join(here, 'screenshots', shot.name), type: 'jpeg', quality: 88 });
  console.log(`wrote screenshots/${shot.name}`);
}
await browser.close();
server.close();
if (errors.length) { console.error('console errors:', errors); process.exitCode = 1; }
else console.log('no console errors');
