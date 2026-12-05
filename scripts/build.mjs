import { cp, mkdir } from 'node:fs/promises';

const site = new URL('../dist/', import.meta.url);
await mkdir(site, { recursive: true });

// archived/ holds the earlier prototype, served at /ridgefront/archived/.
for (const entry of ['index.html', 'src', 'assets', 'archived']) {
  const source = new URL(`../${entry}`, import.meta.url);
  const destination = new URL(entry, site);
  await cp(source, destination, { recursive: true });
}

console.log('Ridgefront is ready in dist/.');
