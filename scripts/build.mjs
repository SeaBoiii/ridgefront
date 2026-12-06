import { cp, mkdir, rm } from 'node:fs/promises';

const site = new URL('../dist/', import.meta.url);
// Start clean, so files removed from the project do not linger in the site.
await rm(site, { recursive: true, force: true });
await mkdir(site, { recursive: true });

// archived/ holds the earlier prototype, served at /ridgefront/archived/.
for (const entry of ['index.html', 'src', 'assets', 'archived']) {
  const source = new URL(`../${entry}`, import.meta.url);
  const destination = new URL(entry, site);
  await cp(source, destination, { recursive: true });
}

console.log('Ridgefront is ready in dist/.');
