import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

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

const h = createHash('sha256');
h.update(await readFile(new URL('./index.html', root)));
await hashFiles(fileURLToPath(new URL('./src', root)), h);
const buildId = h.digest('hex').slice(0, 10);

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
await writeFile(swDest, swSrc.replaceAll('__BUILD_ID__', buildId), 'utf8');

console.log(`Ridgefront is ready in dist/ (build ${buildId}).`);
