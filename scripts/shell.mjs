// The offline shell: what a first visit caches so the game can start without a connection.
// Every module main.mjs reaches (through static and dynamic imports), the stylesheet, and the art
// the title, the menus and the battle HUD show first. Used by the build and by the tests.
import { readFile, readdir } from 'node:fs/promises';

async function moduleGraph(root, entry) {
  const seen = new Set();
  const queue = [entry];
  while (queue.length) {
    const rel = queue.shift();
    if (seen.has(rel)) continue;
    seen.add(rel);
    const src = await readFile(new URL(rel, root), 'utf8');
    for (const m of src.matchAll(/(?:from\s*|import\s*\(\s*)['"](\.{1,2}\/[^'"]+\.mjs)['"]/g)) {
      queue.push(new URL(m[1], new URL(rel, root)).pathname.slice(new URL(root).pathname.length));
    }
  }
  return [...seen].sort();
}

async function filesIn(root, dir, ext) {
  return (await readdir(new URL(dir, root))).sort().filter((n) => n.endsWith(ext)).map((n) => `${dir}${n}`);
}

export async function offlineShell(root) {
  return [
    ...(await moduleGraph(root, 'src/main.mjs')),
    'src/styles.css',
    'assets/fonts/reem-kufi-latin.woff2',
    'assets/icons/icon-192.png',
    'assets/icons/favicon-32.png',
    'assets/art/logo.webp',
    'assets/art/sunscar.webp',
    ...(await filesIn(root, 'assets/art/ui/', '.webp')),
    ...(await filesIn(root, 'assets/art/forge/', '.webp')),
  ];
}
