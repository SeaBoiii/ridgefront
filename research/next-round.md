# Ridgefront: what to improve next (two reviews, compared and combined)

6 December 2026. Two independent reviews of the whole game, then compared:

- **Claude** played it in a real browser (Chromium, 1440×900 and phone sizes), measured frame times and loading, ran 24 skirmishes and all 19 campaign battles with the autoplayer, and checked design precedents on the web.
- **Codex** read the whole codebase, ran 128 skirmishes and 95 campaign runs plus targeted probes in Node, and researched the web. It had no browser, so it could not measure frames or see the live UI.

Neither saw the other's findings until both were written. The autoplayer is a competent stand-in, not a human; win rates below compare situations, they are not player win rates.

## Status (6 December 2026, same day)

All four tiers were worked through. Measured with `scripts/balance.mjs` (new) and in the browser:

- **Tier 1, done:** commanded-wall exploit closed (with a test that fails without the fix); effects no longer grow while paused, particles are capped and stale visual state is pruned; the hover card uses real armour, Forge upgrades and challenge prices (arrows 9%, cuts 33% on a braced Spearman); reverb runs through the music and effects buses (send levels keep the default mix); Reset Campaign clears honours and says what it resets; rescue and protect missions finish only when every unit is home or fallen; Last Stand records waves actually cleared; Tab works inside the Forge; tips use touch wording on touchscreens; the attack tip, battle 4 note and Hold label are fixed; difficulty cards state income and walls; a "Follow big moments" setting; the build cleans `dist/`; `.editorconfig` and LF line endings.
- **Tier 2, done:** the siege hour (8:00 and 12:00: weaker towers, walls take more, safe income shrinks) and an AI that pushes when it has made no progress (respecting each difficulty's caution, not in missions). Skirmish stalls went from several to none in the samples; median lengths 4 to 9 minutes. Mission objectives are required (walls hold at 15% until done) and relief stays leashed except Khalid's rout; idle players no longer win relief battles. Battle 3 re-tuned (won 5/5 by the autoplayer, was 1/3), battle 19 tightened (camp walls 2,800, later and smaller relief, a last assault), Winter Pass wagons sturdier; War Elephants 600 gold; Makuria's archers reach 15% further and cost 15% less, and its spearmen have 20% more health (Makuria went from losing every game to 3/6 wins on Conqueror). The Mubariz and Mangonel are taught when their job appears.
- **Tier 3, done:** touch banner placement (tap Hold, then the field), long-press a card for its details, tap the queue number to cancel, latched tap strikes, a "turn your phone" overlay that also holds the clock; every battle key remappable with hints updated everywhere; text size, Calm flashes, Reduce motion (follows the system setting), dashed enemy team markers; versioned saves, export/restore with validation, a save-failure warning and repair of damaged saves; per-battle loading (the menu now waits for about 0.2 MB instead of 8.5 MB) with a background warm-up and a short veil if a battle's art is not ready.
- **Tier 4, done:** the backdrop and colour grade are cached (a frozen 126-soldier melee went from 39 to 53 fps in headless Chromium; the rest is the soldiers themselves) and effects step down automatically on slow frames; protected units always show framed health bars; raids gather for six seconds with a scouts' warning and a horn before they ride; under load the mix keeps sounds near the camera instead of dropping at random; the battle report has a strength timeline with turning points, the soldier of the battle and a drill to practise after a defeat; each front has its own key, tempo and (for Makuria) scale of the battle music; a local impact on the commanded soldier's big hits.

Still open: Persia and Rome stay the hardest sides on Conqueror (0/6 and 1/4 for the autoplayer); plan commitments (screen, volley, siege) are still announced as they commit rather than before; clustered status symbols; splitting `main.mjs`; a review of the score by a practitioner of Arabic music.

## The verdict

**Fix what is wrong before adding more.** Both reviews independently said not to add another faction, act or resource yet. The biggest gains are: battles that converge instead of stalling, missions where the player (not the relief hero) wins, a handful of real bugs and exploits, phones and keyboards that work fully, and big fights that stay smooth.

## Measurements

| What | Claude | Codex |
|---|---|---|
| Skirmish length (completed) | Recruit 4:32, Soldier 6:03, Veteran 10:00 avg | medians 4:44, 5:45, 7:09, 6:21 |
| Stalemates | 1 of 6 Veteran games hit the 15-min cap | 3 of 128 ran past 30 min (ended at 38–40 min), both citadels untouched at 30 min |
| First citadel hit | 3 to 10 minutes in (first soldier falls at 1–2 min) | field fighting fails to convert into siege progress |
| Campaign | battle 3 won 1/3 (two 15-min stalemates); 11 won 2/3; most wins end with your citadel untouched | battle 3 victories took 9:27–17:49 between 1:30 and 2:49 neighbours; 8 won 2/5, 11 3/5 |
| Faction balance | — | Veteran: player won 8/8 vs Makuria, 2/8 vs Persia; Conqueror Persia won 8/8 |
| Hero relief | — | with **no player commands**, battles 4, 6, 9, 10, 12, 15, 17, 19 were won 3/3 |
| Unit use | autoplayer rarely trains Mubarizun (14) or Mangonels (24) of 832 | Forge: 3.2 projects per battle on average |
| Performance | 60 fps normally; a 120-extra-soldier melee: 40 fps, p95 33 ms (full browser frames) | the simulation alone is 0.28 ms per step at 240 units: **the cost is in drawing** |
| Loading | 8.5 MB in 105 requests before the menu | ~6.7 MB of art blocks the menu |
| Phones | landscape works; portrait cuts off the orders and shows only the citadel; tips say "Press 1" | touch lacks banner placement, inspect and cancel; a tap's attack is overwritten before the next tick |

## Where the two agree (strongest signals)

1. **Battles must converge.** Long stretches with no siege progress, a 15-minute stalemate in battle 3, 39-minute skirmishes.
2. **Battle 3 is a spike** in an otherwise smooth early campaign.
3. **Load only what the battle needs.** Every map, fort and sprite is fetched before the menu appears.
4. **Phones and touch are incomplete.**
5. **Accessibility gaps:** no key remapping, no text/UI scale, flashes and canvas motion ignore reduced motion, allegiance shown mostly by colour.
6. **Saves are fragile:** localStorage only, no export, silent failures.
7. **Split the 3,000-line main module gradually;** no framework rewrite.
8. **Do not add more units, factions or acts yet.**

## Found only by Codex (the ones marked ✔ re-checked in the code by Claude)

- **Exploit:** a commanded Archer can shoot from behind its own walls, which autonomous soldiers cannot (`updateControlled` lacks the wall rule).
- **Agency:** relief heroes win eight missions with no input, sometimes skipping the objective.
- ✔ **Wrong numbers in the hover card:** the Spearman's brace uses medium instead of heavy armour (arrows really do 9%, not 20%; cuts 33%, not 55%). Stats and costs ignore Forge upgrades and challenge prices.
- ✔ **Paused effects grow without limit:** a burning soldier emits a flame every render even at dt = 0.
- ✔ **Audio routing:** reverb returns go straight to the master, so the music and effects sliders cannot silence their echo, and ducking misses it.
- ✔ **Reset Campaign** keeps honours, so stars can come back unearned.
- **Honours/records:** battle 15 awards "all three groups home" with two; Last Stand counts waves as cleared by time.
- **Tab** is captured to cycle soldiers even inside the Forge, breaking keyboard navigation.
- **Camera** jumps to every hero arrival and to the enemy fort on victory even when an objective won.
- **AI warnings** come at the moment of commitment, not before; the audio overload rule drops cues at random.
- **Colour clash:** the Emerald army colour nearly matches Makuria's green.

## Found only by Claude

- **Drawing is the bottleneck:** 40 fps in a big melee, so render work (cached rig parts, batched shadows and markers, particle budgets, an automatic lower-effects step) matters more than simulation speed.
- **Portrait phones are broken** in practice (seen, not inferred), and tips use keyboard wording on touch.
- **Slow opening:** the first hit on a citadel takes 3–10 minutes.
- **Two units barely get built** (Mubariz, Mangonel): give them clearer jobs before adding anything.
- **The build does not clean `dist/`,** so stale files survive locally.
- **Memorability:** a battle report with a strength/gold timeline, turning points and the soldier with most kills; more variety in the synthesised score (per act or faction, victory and defeat stingers).
- **Campaign difficulty choice** (Story / Normal / Hard), since a competent player rarely loses a wall stone while new players hit battle 3.

## Disagreements, and how they resolve

| Topic | Claude | Codex | Combined |
|---|---|---|---|
| Stalemate fix | announced late escalation, "both sides earn more" (Clash Royale's double elixir) | more income can prolong the cycle; the failure is converting fights into siege | **Escalate siege, not income:** after ~8 min an announced "siege hour" weakens towers and strengthens siege, plus AI no-progress detection and a telegraphed centre objective. Measure before and after. |
| Hit-stop | 40–80 ms on big impacts | no universal hit-stop; feedback is already abundant | **Only for the commanded soldier's big hits**, as a local visual emphasis, not a simulation freeze. |
| Difficulty | campaign Story/Normal/Hard | assists with separate records; tune by faction and mission first | **Tune by faction and mission first**, then add an assist option that keeps separate records. |
| Hero relief | not examined | give relief bounded jobs; required objectives | Adopted as is. |

## Combined plan

**Tier 1: fix what is wrong (small, mostly under a day)**
1. Close the commanded-wall exploit (+ test).
2. Stop effects growing while paused; cap particles; prune stale visual state.
3. Make the hover card authoritative (real armour, `defOf`, `costOf`).
4. Route reverb through the music and effects buses.
5. Reset Campaign also clears honours; label what it resets.
6. Battle 15 rescue honour and Last Stand wave records count real arrivals and clears.
7. Tab works normally inside panels; tips say "tap" on touch.
8. Build cleans `dist/`; add `.editorconfig` for line endings.

**Tier 2: gameplay (the biggest player-facing gains)**
1. Battles converge: siege hour, AI no-progress detection, protected siege commitments, telegraphed centre objective.
2. The player wins the mission: required objectives, relief with bounded jobs and no automatic finish.
3. Re-tune battle 3 and the faction matrix (Persia strong, Makuria weak), with a seeded balance test across maps.
4. Faster opening in skirmish (first contact ~60–90 s).
5. Clear jobs for Mubariz and Mangonel (show the siege range against the tower, Watchmen's reach).

**Tier 3: reach and comfort**
1. Phones: portrait prompt or layout; explicit touch actions for banner, inspect and cancel; latched tap input.
2. Input: central action bindings with remapping, hints updated everywhere.
3. One accessibility preset across DOM and canvas: text/UI scale, flash and motion off, non-colour team markers.
4. Saves: versioned, validated, export/import, visible failure notice.
5. Load the chosen battle's art and sounds on demand.

**Tier 4: polish and memorability**
1. Big-fight frame rate: cache rig parts, batch shadows and markers, automatic effects budget.
2. Information hierarchy: objective units' health first, clustered status symbols, optional camera jumps.
3. AI tells: a visible preparation beat before raids and pushes; priority audio for siege, miner danger and objectives.
4. Battle report with a timeline and turning points; drills recommended after the matching mistake.
5. Music variety per act or faction, stingers, separate ambience slider.

**Not now:** new faction, act or resource; universal hit-stop or more shake; permanent stat grinding; framework, WebGL or multiplayer rewrites; public leaderboards before replays can be verified.

## Sources

- The two original reviews: [review-claude.md](review-claude.md) and [review-codex.md](review-codex.md). Their measurement scripts ran in a scratch folder and were not kept; the numbers are reproducible with `new Game({ mode, difficulty, seed, autoplayer: true })` and `tick(0.1)`.
- [Sirlin: Slippery Slope and Perpetual Comeback](https://www.sirlin.net/articles/slippery-slope-and-perpetual-comeback)
- [Gomme and Bartle: Strategy Games, the Components of a Worthy Opponent](https://doi.org/10.1145/3402942.3403018)
- [Official Stick Empires / Stick War 2 guide](https://www.stickpage.com/stickempiresguide.shtml)
- [Clash Royale overtime and double elixir (Supercell release notes)](https://supercell.com/en/games/clashroyale/blog/release-notes/november-update)
- [Juice It or Lose It (GDC)](https://gdcvault.com/play/1016487/Juice-It-or-Lose) and [Vlambeer on action-game feel](https://gamedeveloper.com/design/vlambeer-co-founder-shares-advice-on-building-better-action-games)
- [Game Accessibility Guidelines](https://gameaccessibilityguidelines.com/full-list/), [basic set](https://gameaccessibilityguidelines.com/basic/), [Microsoft XAG 107: Input](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/107), [XAG 103](https://learn.microsoft.com/en-us/xbox/accessibility/xbox-accessibility-guidelines/103)
- [MDN: AudioNode](https://developer.mozilla.org/en-US/docs/Web/API/AudioNode), [MDN: Optimizing canvas](https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API/Tutorial/Optimizing_canvas)
- [Stick War: Legacy on the App Store](https://apps.apple.com/app/id1001780528) (player feedback: troop limits, variety)
