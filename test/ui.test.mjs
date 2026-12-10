// The menus' structure: every screen shares one frame, every link leads somewhere, every tab has
// its page, and the code never reaches for an element that is gone. These run without a browser;
// `npm run test:ui` checks the same screens' layout in one, at desktop, tablet and phone sizes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');
const html = read('index.html');
const css = read('src/styles.css');
const jsFiles = (dir) => readdirSync(new URL(dir, root), { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? jsFiles(`${dir}${d.name}/`) : d.name.endsWith('.mjs') ? [`${dir}${d.name}`] : []));
const js = jsFiles('src/').map((f) => read(f)).join('\n');
const main = read('src/main.mjs');

// ------------------------------------------------------------------ a small HTML reader
const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
function parse(src) {
  const doc = { tag: '#document', attrs: {}, children: [], parent: null };
  let cur = doc;
  const re = /<!--[\s\S]*?-->|<(\/?)([a-zA-Z][\w-]*)((?:\s+[^\s=>/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*(\/?)>|([^<]+)/g;
  for (const m of src.matchAll(re)) {
    if (m[0].startsWith('<!--')) continue;
    if (m[5] !== undefined) {
      cur.children.push({ tag: '#text', text: m[5], parent: cur, attrs: {}, children: [] });
      continue;
    }
    const [, close, rawTag, rawAttrs, selfClose] = m;
    const tag = rawTag.toLowerCase();
    if (close) {
      let n = cur;
      while (n && n.tag !== tag) n = n.parent;
      if (n) cur = n.parent;
      continue;
    }
    const attrs = {};
    for (const a of rawAttrs.matchAll(/([^\s=>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) attrs[a[1]] = a[2] ?? a[3] ?? a[4] ?? '';
    const node = { tag, attrs, children: [], parent: cur };
    cur.children.push(node);
    if (!selfClose && !VOID.has(tag)) cur = node;
  }
  return doc;
}
const doc = parse(html);
const elements = (n = doc) => n.children.filter((c) => c.tag !== '#text').flatMap((c) => [c, ...elements(c)]);
const kids = (n) => n.children.filter((c) => c.tag !== '#text');
const classes = (n) => (n.attrs.class ?? '').split(/\s+/).filter(Boolean);
const has = (n, c) => classes(n).includes(c);
const text = (n) => (n.tag === '#text' ? n.text : n.children.map(text).join('')).replace(/\s+/g, ' ').trim();
const closest = (n, pred) => {
  for (let p = n; p; p = p.parent) if (pred(p)) return p;
  return null;
};
const all = elements();
const byId = new Map(all.filter((n) => n.attrs.id).map((n) => [n.attrs.id, n]));
const within = (n, pred) => elements(n).filter(pred);

// ------------------------------------------------------------------ links and ids
test('every menu link opens a screen that exists', () => {
  const targets = new Set(all.filter((n) => 'data-go' in n.attrs).map((n) => n.attrs['data-go']));
  assert.ok(targets.size > 8);
  for (const t of targets) {
    if (t === 'back') continue;
    const screen = byId.get(`screen-${t}`);
    assert.ok(screen && has(screen, 'screen'), `[data-go="${t}"] has no #screen-${t}`);
  }
});

test('every element the code looks up by id is in the page (or made by the code)', () => {
  const made = new Set([...js.matchAll(/\bid="([\w-]+)"/g), ...js.matchAll(/\.id = '([\w-]+)'/g)].map((m) => m[1]));
  const wanted = new Set([...js.matchAll(/\$\('([\w-]+)'\)/g), ...js.matchAll(/getElementById\('([\w-]+)'\)/g)].map((m) => m[1]));
  const missing = [...wanted].filter((id) => !byId.has(id) && !made.has(id));
  assert.deepEqual(missing, [], `looked up but not in index.html: ${missing.join(', ')}`);
});

test('ids are unique', () => {
  const seen = new Map();
  for (const n of all) if (n.attrs.id) seen.set(n.attrs.id, (seen.get(n.attrs.id) ?? 0) + 1);
  const dupes = [...seen].filter(([, k]) => k > 1).map(([id]) => id);
  assert.deepEqual(dupes, []);
});

test('the stylesheet has no rules for ids that no longer exist', () => {
  // Selector text only (not declarations, where #abc is a colour).
  const selectors = [];
  let buf = '';
  for (const ch of css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/url\([^)]*\)/g, 'url()')) {
    if (ch === '{') {
      if (!buf.trim().startsWith('@')) selectors.push(buf);
      buf = '';
    } else if (ch === '}' || ch === ';') buf = '';
    else buf += ch;
  }
  const made = new Set([...js.matchAll(/\bid="([\w-]+)"/g), ...js.matchAll(/\.id = '([\w-]+)'/g)].map((m) => m[1]));
  const stale = new Set();
  for (const sel of selectors) {
    for (const m of sel.matchAll(/#([a-zA-Z][\w-]*)/g)) if (!byId.has(m[1]) && !made.has(m[1])) stale.add(m[1]);
  }
  assert.deepEqual([...stale], [], `styles for missing ids: ${[...stale].join(', ')}`);
});

// ------------------------------------------------------------------ one frame for every menu screen
const menuScreens = all.filter((n) => n.tag === 'section' && has(n, 'screen') && has(n, 'panel-screen'));

test('every menu screen has the same frame: Back, title, body, then its action', () => {
  assert.ok(menuScreens.length >= 10, `found ${menuScreens.length} menu screens`);
  for (const s of menuScreens) {
    const id = s.attrs.id;
    assert.ok(s.attrs['aria-label'], `${id} needs an aria-label`);
    const [panel, ...rest] = kids(s);
    assert.ok(panel && has(panel, 'panel') && !rest.length, `${id}: one .panel directly inside the screen`);
    const parts = kids(panel);
    const head = parts[0];
    assert.ok(head?.tag === 'header' && has(head, 'panel-head'), `${id}: the panel opens with header.panel-head`);
    const [back, h2] = kids(head);
    assert.ok(back?.tag === 'button' && has(back, 'back') && back.attrs.type === 'button' && back.attrs['data-go'], `${id}: Back comes first in the header`);
    assert.match(text(back), /^‹ Back$/, `${id}: Back reads "‹ Back"`);
    assert.ok(h2?.tag === 'h2' && text(h2), `${id}: the title follows Back`);
    const foot = parts.find((p) => has(p, 'panel-foot'));
    if (foot) {
      assert.equal(parts.at(-1), foot, `${id}: .panel-foot is the last thing in the panel`);
      assert.equal(within(foot, (n) => has(n, 'cta')).length, 1, `${id}: the footer has one main action`);
    }
  }
});

test('buttons say what they are: type="button" everywhere outside forms', () => {
  const untyped = all.filter((n) => n.tag === 'button' && !n.attrs.type).map((n) => n.attrs.id ?? text(n).slice(0, 30));
  assert.deepEqual(untyped, []);
});

// ------------------------------------------------------------------ tabs
const tabbars = all.filter((n) => has(n, 'tabbar'));

test('every tab bar has a page per tab, and the code wires it', () => {
  assert.ok(tabbars.length >= 2);
  for (const bar of tabbars) {
    const panel = closest(bar, (p) => has(p, 'panel'));
    const where = panel.parent.attrs.id;
    assert.equal(bar.attrs.role, 'tablist', `${where}: role="tablist"`);
    assert.ok(bar.attrs['aria-label'], `${where}: the tab bar is labelled`);
    assert.ok(has(panel, 'tabbed'), `${where}: a panel with tabs is .tabbed (a fixed height, so switching never jumps)`);
    const tabs = kids(bar);
    assert.ok(tabs.length >= 2, `${where}: at least two tabs`);
    const keys = new Set(tabs.map((t) => Object.keys(t.attrs).find((a) => a.startsWith('data-'))));
    assert.equal(keys.size, 1, `${where}: every tab uses one data- attribute`);
    const key = [...keys][0];
    const body = within(panel, (n) => has(n, 'tab-body'));
    assert.equal(body.length, 1, `${where}: one .tab-body holds the pages`);
    const panes = within(body[0], (n) => `${key}pane` in n.attrs);
    for (const t of tabs) {
      assert.ok(t.tag === 'button' && has(t, 'tab-btn') && t.attrs.type === 'button' && t.attrs.role === 'tab', `${where}: tabs are button.tab-btn[role=tab]`);
      assert.ok(text(t), `${where}: every tab has a name`);
      assert.equal(panes.filter((p) => p.attrs[`${key}pane`] === t.attrs[key]).length, 1, `${where}: one page for the "${t.attrs[key]}" tab`);
    }
    assert.equal(panes.length, tabs.length, `${where}: no page without a tab`);
    assert.equal(panes.filter((p) => !('hidden' in p.attrs)).length, 1, `${where}: exactly one page shows before any script runs`);
    assert.ok(main.includes(`wireTabs('[${key}]'`), `${where}: main.mjs wires [${key}] with wireTabs`);
  }
});

// ------------------------------------------------------------------ the main menu
const BATTLE_MODES = ['campaign', 'skirmish', 'daily', 'survival', 'muster'];
const COLLECTIONS = ['history', 'armoury'];

test('main menu: battle modes are cartouches, Chronicle and Armoury are collections set apart', () => {
  const menu = within(byId.get('screen-title'), (n) => n.tag === 'nav' && has(n, 'menu'))[0];
  assert.ok(menu, 'the title has nav.menu');
  const btn = (go) => within(menu, (n) => has(n, 'menu-btn') && n.attrs['data-go'] === go)[0];
  const order = within(menu, (n) => has(n, 'menu-btn')).map((n) => n.attrs['data-go']);
  for (const go of [...BATTLE_MODES, ...COLLECTIONS]) {
    const b = btn(go);
    assert.ok(b, `the menu has a ${go} tile`);
    assert.ok(within(b, (n) => has(n, 'ico')).length && within(b, (n) => n.tag === 'span').length && within(b, (n) => n.tag === 'small').length, `${go}: icon, name and a note`);
  }
  for (const go of BATTLE_MODES) assert.equal(closest(btn(go), (n) => has(n, 'menu-collect')), null, `${go} is a battle mode, not a collection`);
  for (const go of COLLECTIONS) assert.ok(closest(btn(go), (n) => has(n, 'menu-collect')), `${go} sits in .menu-collect`);
  const firstCollection = Math.min(...COLLECTIONS.map((g) => order.indexOf(g)));
  assert.ok(BATTLE_MODES.every((g) => order.indexOf(g) < firstCollection), 'every battle mode comes before the collections');
  assert.equal(order[0], 'campaign', 'Campaign leads the menu');
  for (const row of within(menu, (n) => has(n, 'menu-tiles'))) {
    const tiles = kids(row);
    assert.equal(tiles.length, 2, 'a tile row holds a pair');
    assert.ok(tiles.every((t) => has(t, 'menu-btn') && has(t, 'half')), 'paired tiles are .menu-btn.half');
  }
  const minor = within(menu, (n) => has(n, 'menu-minor'))[0];
  assert.ok(kids(minor).every((n) => has(n, 'link-btn')), 'the small links under the menu are .link-btn');
  assert.ok(!kids(minor).some((n) => BATTLE_MODES.includes(n.attrs['data-go'])), 'no battle mode hides among the small links');
});

// ------------------------------------------------------------------ settings
test('settings: every control saves to a real setting, and every group has a tab', () => {
  const defaults = main.match(/const settings = \{([\s\S]*?)\.\.\.store\.get\('settings'/)[1];
  const known = new Set([...defaults.matchAll(/(\w+):/g)].map((m) => m[1]));
  const form = byId.get('settings');
  for (const input of within(form, (n) => n.tag === 'input' && n.attrs.name)) {
    assert.ok(known.has(input.attrs.name), `settings input "${input.attrs.name}" has no default in main.mjs`);
  }
  for (const g of within(form, (n) => n.tag === 'fieldset')) assert.ok(g.attrs['data-setpane'], 'every settings group is a tab page');
});

// ------------------------------------------------------------------ footers, keys and the war horn
test('pinned footers hold only the main action and a short note', () => {
  for (const foot of all.filter((n) => has(n, 'panel-foot'))) {
    const where = closest(foot, (n) => n.tag === 'section')?.attrs.id;
    for (const k of kids(foot)) {
      assert.ok(k.tag === 'button' || (k.tag === 'span' && has(k, 'record')), `${where}: only buttons and a .record note in the footer, not <${k.tag} class="${k.attrs.class ?? ''}">`);
    }
  }
  // The campaign's battle details pin their footer too: the code must not put text inside it.
  assert.ok(!/detail-foot[^;]*\.before\(|cta\.before\(/.test(main.replace(/d\.querySelector\('\.detail-foot'\)\.before\(/g, '')), 'nothing is inserted into the pinned .detail-foot');
});

const keyActions = new Set([...main.matchAll(/\['(\w+)', '[^']*', '(?:Key|Digit|Shift|Alt|Tab|Space|Arrow)\w*'\]/g)].map((m) => m[1]));
for (let n = 1; n <= 8; n++) keyActions.add(`train${n}`);

test('every key shown on screen is a real, rebindable key', () => {
  assert.ok(keyActions.has('defend') && keyActions.has('horn'), 'read the key list from main.mjs');
  const shown = new Set([...all.filter((n) => n.attrs['data-key']).map((n) => n.attrs['data-key']), ...[...js.matchAll(/data-key="([\w$]+)"/g)].map((m) => m[1]).filter((k) => !k.includes('$'))]);
  const unknown = [...shown].filter((k) => !keyActions.has(k));
  assert.deepEqual(unknown, [], `data-key names with no key binding: ${unknown.join(', ')}`);
  for (const n of all.filter((x) => x.attrs['data-title'])) {
    for (const m of n.attrs['data-title'].matchAll(/\[(\w+)\]/g)) assert.ok(keyActions.has(m[1]), `a tooltip names [${m[1]}], which is not a key`);
  }
});

test('every war-horn order has a button in the dock, a key, and a tooltip naming that key', async () => {
  const { RESOLVE_ORDERS } = await import('../src/council.mjs');
  const dock = byId.get('dock');
  for (const o of RESOLVE_ORDERS) {
    const b = within(dock, (n) => n.attrs['data-order'] === o.id)[0];
    assert.ok(b, `${o.name} has a button in the dock`);
    assert.ok(o.key && keyActions.has(o.key), `${o.name} has a key binding`);
    assert.ok(b.attrs['data-title']?.includes(`[${o.key}]`), `${o.name}'s tooltip names its key`);
    assert.ok(within(b, (n) => n.tag === 'kbd' && n.attrs['data-key'] === o.key).length, `${o.name} shows its key`);
    assert.ok(within(b, (n) => n.tag === 'img').length, `${o.name} has its icon`);
  }
});

test('every unit offered in a lineup is a real unit', async () => {
  const { UNITS, COMBAT_TYPES, MUSTER_POOL } = await import('../src/data.mjs');
  for (const t of [...COMBAT_TYPES, ...MUSTER_POOL]) assert.ok(UNITS[t], `${t} is a unit`);
});

test('every Forge project has its painted icon', async () => {
  const { ALL_RESEARCH } = await import('../src/data.mjs');
  for (const r of ALL_RESEARCH) assert.ok(existsSync(new URL(`assets/art/forge/${r.id}.webp`, root)), `assets/art/forge/${r.id}.webp`);
});

// ------------------------------------------------------------------ the app shell
const pngSize = (path) => {
  const b = readFileSync(new URL(path, root));
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
};

test('app icons: the manifest and page point at real files of the sizes they claim', () => {
  const manifest = JSON.parse(read('manifest.webmanifest'));
  assert.ok(manifest.icons.some((i) => i.purpose?.includes('maskable')), 'a maskable icon for Android');
  for (const icon of manifest.icons) {
    const file = icon.src.replace(/^\.\//, '');
    assert.ok(existsSync(new URL(file, root)), `${file} exists`);
    if (icon.type === 'image/png') assert.equal(pngSize(file).join('x'), icon.sizes, `${file} is ${icon.sizes}`);
  }
  for (const link of all.filter((n) => n.tag === 'link' && /icon/.test(n.attrs.rel))) {
    assert.ok(existsSync(new URL(link.attrs.href.replace(/^\.\//, ''), root)), `${link.attrs.href} exists`);
  }
  assert.ok(all.some((n) => n.tag === 'link' && n.attrs.rel === 'apple-touch-icon'), 'an icon for iPhone home screens');
});

test('the offline shell lists only files that exist', () => {
  const shell = read('sw.js').match(/CORE_SHELL = \[([\s\S]*?)\]/)[1];
  for (const m of shell.matchAll(/'\.\/([^']+)'/g)) assert.ok(existsSync(new URL(m[1], root)), `sw.js caches ${m[1]}, which is missing`);
});
