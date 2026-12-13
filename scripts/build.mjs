import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { offlineShell } from './shell.mjs';

const root = new URL('../', import.meta.url);
const site = new URL('../dist/', import.meta.url);

// Compute a short content hash across src/ and index.html so the Service Worker cache busts cleanly on every build.
async function hashFiles(dir, hash) {
  const entries = (await readdir(dir)).sort();
  for (const name of entries) {
    const p = join(dir, name);
    const st = await stat(p);
    if (st.isDirectory()) await hashFiles(p, hash);
    else hash.update(await readFile(p));
  }
}

// Assets are hashed too: an art- or sound-only release must reach players who already have the game.
const h = createHash('sha256');
h.update(await readFile(new URL('./index.html', root)));
await hashFiles(fileURLToPath(new URL('./src', root)), h);
await hashFiles(fileURLToPath(new URL('./assets', root)), h);
const buildId = h.digest('hex').slice(0, 10);

// The offline shell (see shell.mjs), written into the service worker.
const shell = (await offlineShell(root)).map((f) => `'./${f}'`);

// Start clean, so files removed from the project do not linger in the site.
await rm(site, { recursive: true, force: true });
await mkdir(site, { recursive: true });

// archived/ holds the earlier prototype, served at /ridgefront/archived/.
for (const entry of ['index.html', 'manifest.webmanifest', 'sw.js', 'src', 'assets', 'archived']) {
  const source = new URL(`./${entry}`, root);
  const destination = new URL(entry, site);
  await cp(source, destination, { recursive: true });
}

// Stamp deterministic build cache ID into dist/sw.js.
const swDest = new URL('./sw.js', site);
const swSrc = await readFile(swDest, 'utf8');
await writeFile(swDest, swSrc.replaceAll('__BUILD_ID__', buildId).replace('/* __CORE_SHELL__ */', shell.join(',\n  ')), 'utf8');

console.log(`Ridgefront is ready in dist/ (build ${buildId}, ${shell.length} files cached for offline play).`);
