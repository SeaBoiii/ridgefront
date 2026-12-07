<p align="center">
  <a href="https://seaboiii.github.io/ridgefront/"><img src="docs/readme/hero.webp" alt="Ridgefront: hand-inked stick-figure armies clash before a desert citadel, a war elephant on the far flank" width="100%"></a>
</p>

<p align="center"><b>Sand · Steel · Legend</b><br>A hand-inked stick-war strategy game for the browser, set in Arabia and on its frontiers early in the seventh century.</p>

<p align="center">
  <a href="https://seaboiii.github.io/ridgefront/"><img alt="Play in your browser" src="https://img.shields.io/badge/%E2%96%B6%20Play-in%20your%20browser-f0c14b?style=for-the-badge&labelColor=17120d"></a>
  <img alt="No dependencies" src="https://img.shields.io/badge/dependencies-none-5fd39a?style=for-the-badge&labelColor=17120d">
  <img alt="Vanilla JavaScript and Canvas 2D" src="https://img.shields.io/badge/vanilla%20JS-Canvas%202D-4aa3ff?style=for-the-badge&labelColor=17120d">
  <img alt="19 campaign battles" src="https://img.shields.io/badge/campaign-19%20battles-c96b3c?style=for-the-badge&labelColor=17120d">
</p>

Put miners to work in the gold veins, raise an army of hand-inked soldiers, and break the enemy stronghold before they break your citadel. At any moment you can take command of a single soldier and fight in the front rank yourself.

The campaign crosses the Persian front in Iraq and the Byzantine front in Syria, where famous commanders of the early conquests ride to your aid, then turns against the Sa'alik, the outlaw raiders of pre-Islamic Arabian history and poetry, whose soothsayers (kahins) claimed djinn familiars; their final champion is an Ifrit of folklore. Two later acts follow the road up the Diyala to Nahavand, and the Nile from Pelusium to the walls of Dongola, where the Nubian kingdom of Makuria turned the invasion back. Your side, the Free Tribes, and the outlaw confederacy are fictional; the battles are inspired by history, not a record of it.

> **Depicting people:** soldiers and commanders are faceless ink figures, and the Chronicle's portraits never show a face. No prophet, caliph or member of the Prophet's family appears. Persian and Byzantine commanders are shown as able opponents; beaten, they withdraw from the field rather than die on it.

[**Play Ridgefront**](https://seaboiii.github.io/ridgefront/) · [Play the archived first version](https://seaboiii.github.io/ridgefront/archived/)

<table>
  <tr>
    <td width="50%"><img src="docs/readme/battle-elephants.webp" alt="Persian war elephants rear and trample as Naffat fire bursts against them in the orchards of Damascus"></td>
    <td width="50%"><img src="docs/readme/battle-fortress.webp" alt="The army storms a Persian fortress in the Red Wadi; a war elephant lies fallen before the gate"></td>
  </tr>
  <tr>
    <td align="center"><sub>War elephants meet Naffat fire in the orchards of Damascus</sub></td>
    <td align="center"><sub>Storming a Persian fortress in the Red Wadi</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/readme/battle-fire.webp" alt="Khalid ibn al-Walid rides at a burning Roman fortress below a smouldering crater"></td>
    <td width="50%"><img src="docs/readme/battle-collapse.webp" alt="The Roman fortress collapses in a cloud of dust and stone"></td>
  </tr>
  <tr>
    <td align="center"><sub>Khalid rides at a burning Roman fortress on the Harrat of Embers…</sub></td>
    <td align="center"><sub>…and its walls come down</sub></td>
  </tr>
</table>

## Modes

- **Campaign:** nineteen battles in six acts: the Wells, the Persian front, the Byzantine front, the Ifrit, the Road to Nahavand and the Nile. Each introduces a unit, a commander, a hero or a new kind of mission. Not every battle is won by breaking the stronghold: see **Mission objectives** below. The campaign screen groups the battles by act, with each act's stars and progress, opens on the next battle to fight, and answers to the arrow keys. A victory earns a star, and each battle has two **honours** worth a star each, built around what that battle is about: hold out until Khalid arrives without your walls failing, block 30 arrows with braced spearmen, bring down four war elephants, let your Mubarizun duel Theodore, break the Roman walls to bring Khalid in early. Honours from different attempts add up. When a hero is coming to the rescue, the briefing says when, and a countdown under the clock tracks it.
- **Practice drills:** three short battles in How to Play, each built around one decision: shelter your miners from raiders, plant a Hold banner against archers, and brace spearmen against a cavalry charge. They record nothing.
- **Skirmish:** any of eleven battlefields against the Sa'alik outlaws, the Sasanian Persians, the Byzantine Romans or the Makurian Nubians, led by a Recruit, Soldier, Veteran or Conqueror commander, under standard rules or a challenge rule: **No cavalry**, **Small vanguard** (soldiers may fill only 12 army places), **Costly siege** (mangonels cost double, the enemy walls are half again as strong) or **Depleted veins** (your home mines are nearly dug out). The AI uses the same commands as you do.
- **Daily challenge:** one battlefield, enemy, commander, rule and random seed for everyone each UTC day, built from the date and the ruleset version; the seed is shown, the last seven days can be replayed, and your best result for each day is kept. Rewards are cosmetic only.
- **Last Stand:** no enemy stronghold and no end. Outlaw waves grow without limit, with Ghuls every fifth wave and the Ifrit every tenth.
- **Grand Muster** (unlocked by winning the first four acts): choose up to seven units from any side, including the Persian war elephant, the Roman cataphract and the Ghul of outlaw legend, and take your own lineup into battle. Hotkeys follow your lineup order.

## Your army and its heroes

<p align="center"><img src="docs/readme/army.webp" alt="Your eight units and five heroes, drawn by the game's own stick-figure rigs" width="100%"></p>

| Key | Unit | Role |
| --- | --- | --- |
| `1` | Miner | Digs gold and carries it home |
| `2` | Swordsman | Sword and buckler; cheap and fast. Ability: Dust Devil |
| `3` | Archer | Veiled bowman with a recurve bow. Ability: Volley at the cursor |
| `4` | Spearman | Round shield and long spear; braces against arrows, impales riders and stops elephants. Ability: Shield Wall |
| `5` | Camel Rider | Cavalry. A charge from a full gallop sends enemies flying. Ability: Stampede |
| `6` | Naffat | Throws clay pots of burning naphtha; the fire leaps through packed ranks and sets them alight |
| `7` | Mangonel | Rope-pulled stone thrower. Out-ranges the tower and shells walls. Ability: Heavy Stone |
| `8` | Mubariz | Champion duellist: double damage against commanders, Ghuls and elephants. Ability: Challenge |

In some campaign battles help arrives when your walls are failing or the enemy's are cracking. Heroes ride in from behind your citadel; they cannot be commanded and never fall.

| Battle | Hero | What happens |
| --- | --- | --- |
| 4. The Sword Arrives | Khalid ibn al-Walid and the Mobile Guard | A battle you cannot win alone: when the citadel falls below 45%, they ride in and the Persian army breaks |
| 5. The Bridge | al-Muthanna ibn Haritha | The Banu Shayban hold the bridge |
| 6. Day of the Elephants | al-Qa'qa' ibn Amr | His riders arrive band after band and the war elephants panic |
| 9. Ajnadayn | Dirar ibn al-Azwar | The champion throws off his armour and charges |
| 10. Khawlah's Charge | Khawlah bint al-Azwar | She cuts through the Roman lines |
| 12. The Yarmouk | Khalid ibn al-Walid | The Mobile Guard charges into the gap |
| 15. The Trenches of Jalula | Hashim ibn Utba | The main army comes up the Diyala road |
| 16. Nahavand | Nu'man ibn Muqrin, then Hudhayfa ibn al-Yaman | Nu'man commands from the start; when the feigned retreat springs its ambush he falls, and Hudhayfa takes up the command |
| 17. The Gate of Egypt, 18. The Walls of Babylon | Amr ibn al-As | The army comes up from Sinai and presses the siege |
| 19. The Archers of Dongola | Abdallah ibn Sa'd | The governor of Egypt brings up his guard |

## The Forge

Press `G` (or the Forge button) for upgrades that last the whole battle. It is a short list rather than a tree, so it can be read and used in a few seconds mid-battle:

- **Every project names the soldiers it improves.** Their portraits sit on its tile, and once it is done a badge on their unit cards (and the hover card) shows it. Only projects for soldiers you can train in this battle appear: six in the first battle, thirteen with the whole army.
- **One project at a time, and one more can wait.** The header shows what is being forged and what is next; the dock button counts down even when the Forge is closed. `×`, a right-click or `Delete` calls a project off for every coin back.
- **A few purchases a battle.** Each costs two or three soldiers' worth of gold, so a battle affords three to five: the choice is which soldiers to invest in, and when, rather than whether to buy everything.
- **You see it on the field.** Crucible Steel broadens blades and spear heads, Mail Coats put the army in mail, Bodkin and Naphtha Arrows change the arrows, Long Spears lengthen the Spearmen's spears, Camel Barding sews iron plates on the camels, Champions' Oath ties a red band on the Mubarizun, Fire Pots set a burning pot on the Mangonel and its stones alight, Mud-Brick Ramparts add a stone apron to your walls, and the War Camp pitches tents behind the line. The card portraits change too.

| For | Projects |
|---|---|
| Swordsmen, Spearmen, Camel Riders, Mubarizun | Crucible Steel (melee +20%) |
| Every soldier | Mail Coats (+20% health) |
| Archers and the tower | Bodkin Arrows (+25%), then Naphtha Arrows (set foes ablaze) |
| Spearmen | Long Spears (+40% reach, impale riders twice as hard) |
| Camel Riders | Camel Barding (+30% health, charge +20%) |
| Naffatun | Refined Naphtha (+20% heat, fire leaps to two more) |
| Mangonels | Fire Pots (burning stones, +25% splash) |
| Mubarizun | Champions' Oath (+35% health, Challenge 40% sooner) |
| Miners, camp and citadel | Prospector Picks, War Camp (+12 army), Watchmen (tower faster and further), Mud-Brick Ramparts (+40% walls, 30% repaired) |

The enemy commander uses the same Forge: when its line is steady it saves up for a project that strengthens what its army is made of, the War Camp when it is near its limit, or ramparts when its walls are hurt. Why the Forge took this shape is written up in [research/forge.md](research/forge.md).

Riders thrust and cut while they stand as well as at the charge, and their mounts rear into the blow.

## Mission objectives

Eight battles ask for something other than breaking the stronghold, and a strip under the clock tracks how far along you are. Losing your citadel always loses the battle.

| Objective | Battles | What it asks |
| --- | --- | --- |
| Hold | 2. The Ridge Road, 17. The Gate of Egypt | Keep more of your fighters than theirs in a marked zone for a total time |
| Escort | 5. The Bridge, 18. The Walls of Babylon | Bring columns home across the bridge; roll roofed rams to the Roman gate |
| Rescue | 10. Khawlah's Charge, 15. The Trenches of Jalula | Clear the guarded camp, free the captives, cover them all the way home |
| Protect | 11. The Winter Pass | Keep the supply wagons alive until the pass opens, then bring them home |
| Lure | 16. Nahavand | Advance until they see you, fall back past the marker, then turn on the pursuit |
| Survive | 19. The Archers of Dongola | Hold out for five minutes; the walls of Dongola never fall |

Where a mission is the game's invention, the briefing says so, and once a later battle is won the campaign screen tells what really happened: Babylon surrendered on terms rather than to a ram, Nu'man fell at Nahavand, and Dongola ended in the Baqt treaty, not a conquest.

## The enemy

<p align="center"><img src="docs/readme/foes.webp" alt="The Persian, Roman and outlaw armies, each in its own gear, with their commanders and monsters" width="80%"></p>

- **Sasanian Persia:** wicker-shield spearmen, Savaran cavalry and war elephants with archers in a tower on their backs, led by Hormozd, Bahman Jadhuyih, Rostam Farrokhzad, Khurrazad and Mardanshah.
- **The Roman Empire:** spearmen in bronze Spartan-style helmets behind great oval shields; swordsmen, archers and cataphracts in the segmented helmets of the period, led by Theodore, Vahan, Jabalah ibn al-Aiham and George of Babylon.
- **The kingdom of Makuria:** Nubian archers, the "pupil-smiters" of the Arabic sources, behind cowhide-shielded spearmen, led by King Qalidurut. Their arrows hit a quarter harder, and they mass a volley line before they advance.
- **The Sa'alik:** outlaw raiders of the lava fields. Their kahins claim djinn familiars, and the Ghul and the Ifrit of their tales fight with them.

Each side fights to its own plan, and your scouts warn you just before it commits. The Sa'alik **raid**: a few fast swordsmen and riders slip round to cut down your miners, then ride home before your army can catch them. The Persians **screen**: spearmen form up in front of the war elephants, and the whole line comes on together once the screen is ready. The Romans **besiege**: a braced shield wall walks forward in steps until their mangonels reach your walls, then holds there while the stones fall. The enemy commander sees your army only through periodic scout reports, never what you are training, weighs strength by who counters whom, and regroups on a line part-way home instead of running back to the walls.

## Eleven battlefields

<p align="center"><img src="docs/readme/maps.webp" alt="The eleven battlefields: Red Wadi, Reed Marshes, Juniper Heights, Harrat of Embers, Taurus Snows, Euphrates Crossing, Plain of Ctesiphon, Orchards of Damascus, Nile Delta, Dongola on the Nile and Valley of Nahavand" width="100%"></p>

Every battlefield has its own painted backdrop and its own scenery along the far edge of the lane: sandstone hoodoos and camel bones in the Red Wadi; reed houses, reed boats and water buffalo in the marshes; granite, cairns and a shepherd's fold among the junipers of the Sarawat heights; charred acacias, glowing basalt and smoking vents on the Harrat; snow-laden firs and a Roman milestone in the Taurus; a waterwheel and well-sweep on the Euphrates; Sasanian brick ruins and date palms at Ctesiphon; cypresses, pomegranates and a fallen Roman column in the orchards of Damascus; papyrus, sycamores and feluccas in the Nile Delta; doum palms, granite and Nubian houses at Dongola; and poplars, oaks and stone walls in the valley of Nahavand. Each map also has its own weather and recorded ambience.

## Strongholds that crack, burn and fall

<p align="center"><img src="docs/readme/forts.webp" alt="Your desert citadel, the Persian fortress, the Roman fortress and the outlaw stronghold" width="100%"></p>

A fortress shows its health. At 80, 60, 40 and 20% it cracks, burns, is breached and starts to give way: the damage is cut from each fortress's own painting, so cracks, soot, broken battlements and breaches sit on the masonry, and fires and smoke rise from them. When the walls give out they split into pieces that slump into a cloud of dust and stone, leaving a smoking stump on the field.

**The siege hour.** A battle still undecided at 8:00 turns on the walls (announced by war drums 30 seconds ahead): towers shoot slower, walls take half as much again from every blow, and the defender's safe income (spoils at the gate and the sheltered miners' inner vein) is halved; at 12:00 walls take double and safe income drops to a fifth. Commanders who have not dented the enemy walls for a while stop trading blows at the centre and commit to a push. Battles that used to stall for half an hour now end, usually within 4 to 9 minutes. Missions with their own clock (Hold, Escort, Rescue, Protect, Survive, Lure) are not affected, and in those the objective is the way to win: the enemy walls hold at 15% until it is done, so a relief force cannot win the battle for you. Relief fights at your line and joins your attack; only Khalid's rout at the Sword Arrives sweeps on by itself.


## Holding the gate

An army pinned at its own gate can still pay for a counter-attack:

- **The inner vein:** shelter your miners (`R`) and they work a vein inside the citadel, safe from the enemy but slower than the open deposits, while every three of them add an arrow to the tower.
- **Spoils (ghanima):** enemies who fall in your own third of the field leave a fifth of their cost behind.

Under your gold, small tags show what the inner vein and the spoils are paying right now, and hovering the income shows the full breakdown. A unit you cannot yet afford shows on its card how many seconds of steady income it needs.

New recruits march out through the gate, and every army forms up in front of its own walls, so nobody can fight from behind them.

Gold comes from ink-drawn deposits of veined boulders, layered seams and quartz. You can watch each one run dry: the veins dull, the nuggets vanish, cracks open and rubble piles up.

## Learning the counters

Hover a unit card for its inspect panel: cost, army space, health, reach and armour; small portraits of what it beats and what beats it; and exact damage notes worked out from the game's own damage table (a braced Spearman takes 20% of arrow damage from the front, for example). When a braced Spearman turns an arrow, the shield glints. Field orders (tips) stay until you dismiss them, and the **Orders** button reopens any you have already seen. Some appear exactly when you need them: when raiders go for your miners, when enemy archers first loose at your line, and when riders charge while you have spearmen.

## The Chronicle

<p align="center"><img src="docs/readme/ui-chronicle.webp" alt="The Chronicle: Khalid ibn al-Walid's painted portrait beside his animated stick figure, with the commanders not yet met shown as black silhouettes" width="80%"></p>

The Chronicle collects your army, the enemy's troops and the commanders of the conquests. Each entry has its stick figure on a small stage; commanders also have a painted portrait, history notes and sources. Anything you have not unlocked or met in battle yet waits there as a black silhouette, with a hint of where to find it.

## Armoury, settings and cheats

<p align="center"><img src="docs/readme/ui-title.webp" alt="The title screen over the orchards of Damascus" width="70%"></p>

- **Armoury:** nineteen achievements unlock army colours, banner emblems, banner styles, head-cloth colours and mount coats. Your choices show on your soldiers, mounts, the Hold banner and the citadel's banners.
- **Settings:** sound levels and mute; screen-shake strength (capped, so a volley never turns the screen to jelly), ink splatter, weather, name tags, health bars, status symbols over units (braced, ready to charge, burning, panicking) and team markers at their feet; battle speed (Steady, Normal, Swift), edge scrolling and field tips; and a summary of your saved progress with reset buttons. Reading and comfort: text size, Calm flashes (no white flash or red pulse), Reduce motion (no shake or camera jumps, fewer particles; on by default if your system asks for less motion) and an Ambience volume. Keys: every battle key can be remapped, and the hints on cards, buttons and tips follow. Saved data: export your progress as a file and restore it, and a warning appears if the browser refuses to save.
- **Cheats:** a hidden menu, for testing and for fun. To reveal it, click the logo on the title screen five times quickly, then type `ridge`; `` ` `` opens it during a battle. Any cheat marks the battle "Cheats used", and it then records nothing: no stars, best times, records, achievements or tallies. The unlock switches open campaign battles, the Grand Muster and the Armoury on this device without marking anything as earned.

## Controls

| Input | Action |
| --- | --- |
| `1`–`8` or the cards | Train a unit (keys follow the order of the unit bar) (`Shift` + number or right-click a card cancels one) |
| `Q` / `W` / `E` | Defend / Hold at the banner / Attack |
| Right-click the field | Plant the Hold banner there |
| `R` | Shelter miners in the citadel: they man the tower and work the inner vein |
| `G` | Open the Forge |
| Hover a unit card | Inspect it: numbers, counters and damage rules |
| Click a soldier, or `C` | Take command of it (`Tab` cycles soldiers) |
| `A` / `D` | Move the commanded soldier |
| `Space` or click | Strike |
| `F` | Use its ability |
| `Esc` | Release command, close the Forge, or pause |
| Scroll, drag, arrow keys or the minimap | Look around (`Space` jumps to the front) |
| `P` / `M` | Pause / mute |

On touch screens, drag to look around, tap a soldier to command it, and use the on-screen pad.

## Sound and music

- **Music** is synthesised live with the Web Audio API: oud, qanun, ney, zurna, darbuka, daf, riq and naqqara kettle drums over a bowed drone. The battle score is in maqam Hijaz on D and builds as the fighting intensifies; the menu theme is in maqam Bayati, with its true quarter-tone second, carried by the ney.
- **Battle sounds** layer real recordings over synthesised bodies: steel on steel, shields, bows and arrows, falling bodies, camels, horses and elephants, war drums and a natural horn, mangonels, fire, pickaxes, coins and collapsing stone. Every map has a recorded ambience bed (desert wind, frogs in the reeds, mountain wind, the rumble of the lava field, a snowstorm, the river, bees in the orchards). Each take is re-pitched slightly at random so repeats never sound identical, and the game falls back to pure synthesis if the recordings cannot load.
- All recordings are CC0 or CC BY, from [freesound.org](https://freesound.org/); they were found with OpenAI Codex, which checked each licence on its own page. Every file, its author and licence is listed in [`assets/audio/CREDITS.md`](assets/audio/CREDITS.md).

## Run and verify

Install Node.js 22 or later. The game itself uses native ES modules and Canvas 2D, with no dependencies; Playwright is a development dependency, for the menu checks below.

```sh
npm install
npm test
npm run test:ui
npm run preview
```

Open the URL printed by the preview server. `npm run build` stages the static site in `dist/`. GitHub Actions runs both test suites on pull requests and deploys successful builds from `main` to GitHub Pages.

The menus are checked in two ways, so a new feature cannot quietly break them:

- `npm test` includes `test/ui.test.mjs`, which reads `index.html`, the scripts and the stylesheet without a browser. It checks that every menu screen has the same frame (Back first, then the title, the body, and one main action in the footer), that every menu link leads to a screen, that every tab has its page, that the code never looks up an element that is gone and the stylesheet styles none, that every setting has a default, and that the battle modes and the collections (Chronicle, Armoury) keep their places on the main menu.
- `npm run test:ui` builds the game and opens every menu screen, every tab and the main flows in Chromium at six sizes: desktop, a short laptop, a tablet, and phones held sideways, upright and small. It does so on a new save and on a late-game save full of stars, veterans and records. On each, nothing may stick out past the screen (except in strips made to scroll), no title, tab or button may be cut off, Back and the main action must be on screen and uncovered, everything must be at least 32 px to tap on touch screens, and the title's logo, menu and footer must not overlap. The first run needs `npx playwright install chromium`.

The battle simulation in `src/sim/` is headless and deterministic for a given seed, so the tests play full AI-versus-AI battles and every campaign level in Node in a few seconds.

`node scripts/balance.mjs [seeds] [cap] [difficulties] [factions]` plays seeded skirmishes with the autoplayer for every enemy faction and difficulty and prints wins, stalls, median length, when a citadel is first hit and Forge use; `node scripts/balance.mjs campaign` does the same for every campaign battle. Use it before and after a balance change.

| Path | Contents |
| --- | --- |
| `src/data.mjs` | Units, factions, heroes, damage table, research, maps, difficulties, campaign and tips |
| `src/meta.mjs` | Achievements and the colours, emblems and banners they unlock |
| `src/honours.mjs` | Mission honours: each campaign battle's second and third stars |
| `src/history.mjs` | History notes on the commanders and battles (researched with Codex; full notes in `research/heroes.md`) |
| `src/sim/` | Fixed-step simulation, seeded RNG and the AI commander with its faction plans |
| `src/render/rig.mjs` | Procedural stick-figure rigs: forward and inverse kinematics, keyframed attacks, speed-blended walk, run and camel gaits, and the costumes |
| `src/render/props.mjs` | Each map's scenery: painted sprites with ink-drawn fallbacks, and the War Camp |
| `src/render/art.mjs` | Loader for the painted gold deposits (three stages of working), foreground clumps and siege vehicles; each falls back to an ink drawing until it loads |
| `src/render/fortdamage.mjs` | Staged fortress damage and the collapse, cut from each fortress's own sprite |
| `src/render/effects.mjs` | Verlet ragdolls (the fallen settle back into the ground), soft smoke and dust puffs, stone shards, decals, merged gold pop-ups, lightning and shockwaves |
| `src/render/renderer.mjs` | Camera, parallax backdrop, fortresses, weather (including sandstorms), colour grading and minimap |
| `src/audio.mjs` | Recorded and synthesised sound effects, ambience and adaptive music |
| `src/main.mjs` | Menus, the Chronicle, HUD, input and the frame loop |
| `assets/audio/` | The recordings and their credits |
| `docs/readme/` | Images for this page, composed from the game's own art and rigs |
| `research/` | Design research: [ways to improve the game](research/game-improvements.md) (its top five are now in the game) and the [history notes](research/heroes.md) |
| `archived/` | The first version of the game, served at `/ridgefront/archived/` |

## Artwork

Soldiers, horses, camels, elephants, mangonels, ragdolls and effects are drawn in code. The painted art is in `assets/art/`.

- Generated with OpenAI image generation through Codex: every map's scenery sprites in `props/`, the emblems in `emblems/`, the ornaments in `ui/`, the `reed-marshes.webp`, `juniper-heights.webp`, `harrat-of-embers.webp`, `euphrates.webp`, `ctesiphon.webp` and `damascus.webp` backdrops, the portraits in `portraits/` (every figure is seen from behind or with the face hidden), `fort-persian.webp`, `fort-roman.webp`, `fort-outlaw.webp`, the gold deposits in `deposits/` (four kinds of rock, each full, half worked and spent), the foreground clumps in `foreground/`, the ram shed and supply cart in `siege/`, the Forge's project icons and workshop painting in `forge/`, and this page's banner.
- Generated with Higgsfield (GPT Image 2.6): `fort-player.webp` (the desert citadel), `logo.webp`, `sunscar.webp` (Red Wadi) and `frostmere.webp` (Taurus Snows).

The display type is [Reem Kufi](https://github.com/aliftype/reem-kufi) by Khaled Hosny and the Reem Kufi Project Authors, under the SIL Open Font License 1.1 (`assets/fonts/OFL.txt`).

<details>
<summary>Art prompts</summary>

Shared direction for the Codex art: an original side-view 2D strategy game set in Arabia, Iraq, Syria and the Roman frontier in the early seventh century; hand-painted layered ink and gouache with crisp dark ink outlines; no people (except the README banner's faceless stick figures), text, logos, frames or religious symbols. Scenery sprites are single isolated objects on a transparent background with no painted ground patch, lit to match their map.

- `reed-marshes.webp`: the Mesopotamian marshes where the Tigris and Euphrates meet, at misty dawn: tall feathery reed beds, channels of still silver water, arched reed houses (mudhif) on islands, slender black reed boats, scattered date palms; a flat damp olive-green foreground plain.
- `juniper-heights.webp`: the high Sarawat mountains of western Arabia in the evening: steep granite ridges, dark rounded juniper woodland, ancient dry-stone farming terraces, a winding ridge road, distant stone watchtowers, mist in the valleys, a copper and amber sky; a flat stony ochre foreground plain.
- `harrat-of-embers.webp`: a black basalt lava field at dusk with a fantasy edge: fissured basalt and old lava flows, dark cinder cones, a smouldering crater with a red-orange glow and a thin column of ash, a few dead acacias, a sky of smoke grey and ember orange; a flat ash-grey foreground plain.
- Scenery: red sandstone hoodoo, red rocks, tamarisk, camel bones, caravan cairn (Red Wadi); Sasanian brick arch and pillar ruins, date-palm grove (Ctesiphon); waterwheel (noria) and well-sweep (shaduf) (Euphrates); cypresses, pomegranate tree, vine terrace, fallen Roman column (Damascus); reeds, reed boat, water buffalo, reed stack (marshes); tall Arabian juniper, granite outcrop, shepherd's fold (Juniper Heights); ember-cracked lava rocks, charred acacia, fumarole vent (Harrat); snow-laden fir, snowy rocks, milestone, timber watch post, frosted dead tree (Taurus).
- `deposits/`: painted gold deposits that miners dig at, wider than tall, in neutral warm grey-brown rock so they sit on any map: `boulders` (four weathered boulders with gold veins), `seam` (a low shelf of stratified rock with a broad gold seam), `quartz` (milky quartz boulders with gold-bearing crystals) and `rich` (a big lode with thick veins and gold crystals). Each in three stages made by editing the first, so the rocks line up: `full`; `worked` (half the gold chipped out, pale chisel scars, chips at the foot); `spent` (no gold, cracks, rubble, a worn pickaxe leaning on the rock).
- `foreground/`: low, wide clumps drawn right in front of the camera along the bottom of the field, their bases cut straight as if they continue below the screen: dry desert grass and saltbush, red sandstone, river reeds, green grass with wildflowers, lichened granite stones, black basalt with ash, snow-capped rocks, frosted winter grass, Nile cataract granite, purple thistles, papyrus.
- `siege/`: drawn without wheels, people or animals (the game draws turning wheels, the pushers and the camel): `ram-shed` (the timber frame of a battering ram under a roof of stitched wet ox hides, open sides) and `cart-bed` (a plank cart loaded with sacks and jars under a canvas awning, with shafts reaching forward).
- `forge/`: upgrade icons in one set: one object (or two or three related ones) at a slight three-quarter angle on a transparent square, bold enough to read at 48 pixels: a watered-steel blade over a crucible, a riveted mail coat, bundled bodkin arrows, a burning arrow, a leaf-bladed spear before a round shield, quilted lamellar camel barding, a glazed naphtha grenade, a burning pitch-wrapped stone, a champion's helmet with a red band, a pickaxe on a gold vein, a black goat-hair tent with a spear rack, a mud-brick watchtower with a brazier, a mud-brick rampart with a basket of bricks; and `header.webp`, the dim interior of an army forge at night (anvil, glowing hearth, bellows, hanging tongs, racks of blades), darker on the right for text.
- README banner: a side-view desert battle at golden hour; a sandstone citadel with indigo falcon banners, faceless stick-figure soldiers with round shields, spears, swords and bows, a camel rider and a horse rider; the enemy host with tall oval shields and a war elephant with a tower; arrows over red sandstone arches.
- `fort-player.webp`: Production game sprite for an original side-view 2D strategy game set in a fantasy ancient Arabian desert. A hand-painted desert citadel seen exactly from the side (orthographic side elevation), facing right: one tall square watchtower on the left built of sun-baked mud brick and pale sandstone, with stepped triangular Arabian crenellations, narrow arched windows, rows of protruding palm-wood beam ends and a shaded wooden lookout platform with a striped awning on top; a lower crenellated curtain wall in the middle; a squat gatehouse on the right with a tall horseshoe-arched wooden gate studded with bronze nails. Two long indigo-blue cloth banners with a simple gold falcon emblem hang from the tower, a few date palm fronds peek over the wall, brass lanterns beside the gate, weathered ochre plaster with cracks and patches of exposed brick. Layered ink and gouache painting with crisp dark ink outlines, warm sand, ochre and terracotta palette with indigo and turquoise accents, soft light from the upper left. The whole structure fully visible, centered, standing on a flat base with a thin strip of sandy ground and a few stones. Isolated on a fully transparent background. No people, no text, no writing, no religious symbols, no domes, no minarets, no frame, no shadow box.
- `logo.webp`: Title logo wordmark for an original 2D strategy video game set in a fantasy ancient Arabian desert. The single word RIDGEFRONT spelled exactly R-I-D-G-E-F-R-O-N-T in bold, wide, chiseled capital Latin letters with subtle angular serifs inspired by Kufic calligraphy, hammered antique gold and warm brass with a thick dark ink outline and a deep lapis-blue inner bevel, hand-inked with crisp edges. Behind the word: a low silhouette of a rocky desert ridge with two crossed straight double-edged swords rising above the centre, and a thin band of interlaced geometric arabesque ornament under the letters. Clean and readable at small sizes, centered composition, isolated on a fully transparent background. No other text, no tagline, no Arabic script, no religious symbols, no crescent, no stars, no frame, no background scene.
- `sunscar.webp`: Ultra-wide landscape background for an original side-view 2D strategy game. Paint a vast red sandstone canyon at late golden afternoon in layered ink and gouache: towering layered mesas and natural stone arches, distant buttes fading into dusty heat haze, a few dry junipers and scrub on ledges, warm ochre, terracotta and rust palette under a pale turquoise sky with long thin clouds. The sky and cliffs fill the top two-thirds. The lower quarter is a nearly level, quiet dusty earthen plain running from left to right, uncluttered, for overlaying small animated characters later. Clear atmospheric perspective, fine hand-painted texture, restrained contrast. No characters, buildings, flags, text, logo, borders, or interface.
- `frostmere.webp`: Ultra-wide landscape background for an original side-view 2D strategy game. Paint a frozen high mountain pass on a clear winter morning in layered ink and gouache: snow-covered jagged peaks, a frozen waterfall on a cliff, dark pine forests dusted with snow, drifting snow haze in the valleys, cold blue, slate and soft violet palette with a pale gold sunrise glow behind the peaks. The sky and mountains fill the top two-thirds. The lower quarter is a nearly level, quiet snowy earthen plain running from left to right, uncluttered, for overlaying small animated characters later. Clear atmospheric perspective, fine hand-painted texture, restrained contrast. No characters, buildings, flags, text, logo, borders, or interface.

</details>
