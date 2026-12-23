# Run, verify and find your way

For people who work on the code. Part of [the Ridgefront Chronicle](../README.md).

## Run and verify

Install Node.js 22 or later. The game itself uses native ES modules, Canvas 2D and WebGL2, with no dependencies; Playwright is a development dependency, for the menu checks below.

```sh
npm install
npm test
npm run test:ui
npm run preview
```

Open the URL printed by the preview server. `npm run build` stages the static site in `dist/`. GitHub Actions runs both test suites on pull requests and deploys successful builds from `main` to GitHub Pages.

The menus and the battle HUD are checked in two ways, so a new feature can't quietly break them.

`npm test` includes `test/content.test.mjs`, which checks the game's data against the code that reads it:
- every Forge upgrade a battle (or a playable side) offers can be bought there;
- battle phases use only the keys the phase code reads;
- every spawned, trained or unlocked unit, map and ally exists;
- trial rules name units the battle has;
- the Last Stand forges real technologies, and every wave mutator does something;
- every commander a speech waits for takes the field;
- every Field School target is on the page.

It also includes `test/ui.test.mjs`, which reads `index.html`, the scripts and the stylesheet without a browser. It checks that:
- every menu screen has the same frame: Back, title, body, and one main action in a pinned footer;
- every link leads to a screen, and every tab to its page;
- no code looks up, and no style targets, an element that is gone;
- every key shown on screen is a real binding;
- every war-horn order has a button, a key and a tooltip naming it;
- every Forge project has its icon.

`test/atlas.test.mjs` checks the campaign map and the lessons: every battle has one place inside the map, no pin hides another, every lesson is at most nine words, and each points at a card or control that exists.

`test/render.test.mjs` holds the picture to its rules: how the quality steps up and down, what is kept and what is dropped, and that both ways of drawing have what they need. `test/readme.test.mjs` checks the guidebook: every link inside the repository, every picture and every note must exist, and every commander and battle must be in it.

`npm run test:ui` builds the game and opens every menu screen, every tab and the main flows in Chromium.
- **Sizes (seven):** desktop, a short laptop, a tablet, and phones held sideways (with and without the browser's address bar), upright and small.
- **Saves:** a new one, and a late-game one full of stars, veterans and records.
- **On every screen:**
  - nothing may stick out past the screen, except in strips made to scroll;
  - no title, tab or button may be cut off;
  - Back and the main action must be on screen and uncovered;
  - no text may be smaller than 12 px;
  - on touch screens, everything must be at least 32 px to tap, and every battle control 44 px;
  - tapping a unit card must open nothing over the field.
- **In battle:**
  - a first battle (speeches and tips on) shows at most eight controls, and its speech, tips, guide and announcements never overlap;
  - its first lesson points at the Miner card, and doing it brings the next, which counts your Swordsmen;
  - every order and tool is inside the window, with its words inside it;
  - the Forge leaves the left half of the field in view, the field keeps at least 230 px of height, and a solo battle slows while the Forge is open;
  - dragging the Hold banner moves the line;
  - at low gold, every unit card shows a name and a price, the wait never sits on the price, and its accessible name is a full sentence;
  - keys behind the pause menu do nothing, and a focused button in the briefing never starts the battle;
  - on a new save, Start opens the first briefing, and the locked modes and the War Council stay shut.
- **The Chronicle:** a battle on a commander's page opens to its account and its sources, at every size.
- **Painted light:** a battle is drawn by the WebGL2 compositor, goes on in plain 2D when the graphics card is taken away, and is painted again when it returns.
- **Elsewhere:** the phone Chronicle steps back to its list; installed on a phone, the title fills the screen under the clock and camera; and after one visit, the game starts offline.

The first run needs `npx playwright install chromium`. Where that download is blocked, point `CHROMIUM_PATH` at an installed browser. Use Chromium's headless shell, as GitHub does: the tests ask it to draw text with full hinting, which makes words a little wider than the full browser shows them, and only the shell listens.

The battle simulation in `src/sim/` is headless and deterministic for a given seed, so the tests play full AI-versus-AI battles and every campaign level in Node, without a browser.

## How a frame is drawn

1. The simulation steps, always at the same rate.
2. The renderer draws soldiers, ground and walls in ink on a 2D canvas (`src/render/renderer.mjs`).
3. With a real graphics card, the compositor (`src/render/gl/`) puts the moving backdrop behind the ink, lights it, and adds shadows, smoke, weather, bloom and colour. Without one, or on low quality, the renderer paints a simpler version of the same things in 2D.
4. Health bars, names and other words go on top, untouched by light.

`src/render/quality.mjs` watches the time between frames and moves the picture up and down five steps. It never touches the simulation. A browser that draws WebGL in software gets the 2D picture, since that is faster there; Settings, Display, Quality: High overrides it.

## Balance tools

`node scripts/balance.mjs [seeds] [cap] [difficulties] [factions]` plays seeded skirmishes with the autoplayer and prints wins, stalls, median length and Forge use. `node scripts/balance.mjs campaign` does the same for every campaign battle. Use it before and after a balance change.

`node scripts/strategies.mjs campaign|skirmish [seeds] [difficulty]` plays the same battles with bots that each follow one rule (only archers, only engines, a mixed army). It shows when a single kind of soldier wins too much.

`node scripts/feel.mjs [seeds] [casual,bold,careful] [difficulty] [battle ids]` plays the campaign the way an ordinary player might, and prints how the battles feel: how many are won, how long nothing happens, how often the lead changes, and how many recruits die at the gate. What it showed, and what changed because of it, is in [research/gameplay-review.md](../research/gameplay-review.md).

A change to how battles play out needs a new `RULES_VERSION` in `src/data.mjs`. It keeps daily records apart, warns before an old replay, and stops two different versions from meeting in multiplayer.

## Where things are

| Path | Contents |
| --- | --- |
| `src/data.mjs` | Units, factions, heroes, damage table, research, maps, difficulties, campaign and tips |
| `src/council.mjs` | Doctrines, gambits, war-horn orders, veteran ranks and traits, playable factions |
| `src/meta.mjs` | Achievements and the colours, emblems and banners they unlock |
| `src/speeches.mjs`, `src/voice-manifest.mjs` | The commanders' lines, their translations and recordings |
| `src/history.mjs`, `src/timeline.mjs` | History notes on the commanders and battles, and the war's timeline |
| `src/atlas.mjs`, `src/atlas-coast.mjs` | The campaign map: its painter, and its coastline (made by `scripts/atlas-coast.mjs`) |
| `src/sim/` | Fixed-step simulation, battlefield features, seeded RNG and the AI commander |
| `src/render/` | The renderer; the field's own light, shadows, ground and stones; scenery, fortress damage, effects and banners; and the soldiers: their poses (`rig.mjs`), clothes (`dress.mjs`), the war elephant (`elephant.mjs`), and the kahin and the jinn (`jinn.mjs`) |
| `src/render/gl/` | The WebGL2 compositor, its shaders and its sprite batch |
| `src/audio.mjs` | Recorded and synthesised sound effects, ambience and adaptive music |
| `src/main.mjs` | Menus, the Chronicle, HUD, input and the frame loop |
| `src/fieldschool.mjs` | Which battle brings each battle control |
| `test/`, `ui-tests/` | The unit and structure tests, and the browser checks |
| `docs/readme/` | Images for the README, taken from the game and composed from its own art |
| `research/` | Design research and plans, including the [history notes](../research/heroes.md), the [UI plan](../research/ui-polish-plan.md) and the [beginner plan](../research/ui-beginner-plan.md) with [its research](../research/ux-research.md) |
| `archived/` | The first version of the game, served at `/ridgefront/archived/` |
