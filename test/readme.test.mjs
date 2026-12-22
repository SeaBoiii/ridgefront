// The README is a guidebook, with a note behind every claim. These checks keep it whole: a link, a
// picture or a note that goes missing should fail here and not in front of a reader.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CAMPAIGN } from '../src/data.mjs';
import { HISTORY } from '../src/history.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (file) => readFileSync(join(root, file), 'utf8');
const PAGES = ['README.md', 'docs/development.md', 'docs/artwork.md'];
const README = read('README.md');

// The name GitHub gives a heading's anchor.
const anchor = (heading) => heading.replace(/<[^>]+>|[*_`]/g, '').trim().toLowerCase().replace(/[^\p{L}\p{N}\- ]/gu, '').replaceAll(' ', '-');

test('every link and picture in the documents leads somewhere', () => {
  for (const page of PAGES) {
    const text = read(page).replace(/```[\s\S]*?```/g, '');
    const anchors = new Set([...text.matchAll(/^#{1,6} (.+)$/gm)].map((m) => anchor(m[1])));
    const links = [...text.matchAll(/\]\(([^)\s]+)\)|(?:src|href)="([^"]+)"/g)].map((m) => m[1] ?? m[2]);
    for (const link of links) {
      if (/^https?:/.test(link)) continue;
      if (link.startsWith('#')) assert.ok(anchors.has(link.slice(1)), `${page}: no heading for ${link}`);
      else assert.ok(existsSync(join(root, dirname(page), link.split('#')[0])), `${page}: ${link} is not there`);
    }
  }
});

test('every note is written, and every written note is used', () => {
  const used = new Set([...README.matchAll(/\[\^([\w-]+)\](?!:)/g)].map((m) => m[1]));
  const written = [...README.matchAll(/^\[\^([\w-]+)\]: \S/gm)].map((m) => m[1]);
  assert.equal(new Set(written).size, written.length, 'a note is written twice');
  assert.deepEqual([...used].sort(), [...written].sort());
});

test('the guidebook has every battle, every commander and no spare pictures', () => {
  CAMPAIGN.forEach((battle, i) => assert.ok(README.includes(`**${i + 1}. ${battle.name}**`), `battle ${i + 1}, ${battle.name}`));
  for (const who of HISTORY) assert.ok(README.includes(`assets/art/portraits/${who.id}.webp`), `${who.name} has no entry`);
  for (const file of readdirSync(join(root, 'docs/readme'))) assert.ok(README.includes(`docs/readme/${file}`), `${file} is not shown`);
});
