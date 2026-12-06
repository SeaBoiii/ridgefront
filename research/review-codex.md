# Ridgefront: independent design and technical review

6 December 2026

**Improve player agency, rule accuracy and match closure before expanding the campaign or roster.** Ridgefront already has a distinctive combination: economical army management, playable individual soldiers, expressive procedural animation, and a historical setting that explicitly distinguishes fiction from history. The next release should make those strengths more dependable.

## Evidence and limits

I read the README first, then the three requested research documents, followed by the simulation, data, application, rendering, audio, progression, HTML/CSS and tests. Earlier recommendations are context, not independent validation; objectives, faction plans, counter inspection and daily challenges already exist.

I ran all **56 tests successfully**, plus reproducible Node experiments in this directory. No git commands were used and no repository files were modified. Live web research supplies design precedents and technical guidance, linked below.

The main sample comprises **128 skirmishes**: seeds 1–8, all four difficulties and factions, default Red Wadi, `tick(0.1)`, capped at 1,800 simulated seconds. The player autoplayer always uses Veteran settings; these are comparative diagnostics, **not human win rates**. Another 95 runs cover every campaign battle with five seeds and the campaign test's player configuration. Separate probes test inactivity, economy, damage, rendering and stress loads.

Browser automation was unavailable, and the deployed URL could not be opened through the web tool. Visual observations therefore combine source inspection with repository screenshots, which may predate current UI. I did not perform a live listening test or measure browser/GPU frame time.

## Findings

### 1. Core loop, economy and combat

The economy has useful recovery mechanisms. Baseline income is 2 gold/second; sheltered miners contribute 0.8 each; home-ground kills return 20% of cost. Three sheltered miners fund a 120-gold Swordsman in about 27 seconds from zero, before spoils. In an isolated 180-second probe, three working miners produced **11.16 total gold/second**, compared with **4.40 sheltered**; eight produced 21.91 versus 8.40. Recovery is real, with a meaningful opportunity cost (`src/sim/game.mjs:19–28`, `economy`, `updateMiner`). Preserve it: worker losses already compound military losses, the feedback problem described by [Sirlin's analysis](https://www.sirlin.net/articles/slippery-slope-and-perpetual-comeback).

The roster has sufficient roles: inexpensive swords, protected archers, spear screens, charging cavalry, crowd-burning Naffatun, siege and champion duels. Long Spears and Fire Pots offer useful specialization. The Forge averaged **3.20 completed player projects** per skirmish, broadly supporting its intended few-purchases cadence. However, 19/128 runs completed six or more, while 32 completed zero or one. Evaluate choice timing and army composition before adding upgrades; this sample cannot establish optimal builds.

**Direct command bypasses the own-wall safety rule.** Autonomous recruits must leave the wall before fighting, but `updateControlled` has no equivalent check. A commanded Archer stayed at x=328, behind the legal line x=403, fired 25 shots over 30 seconds, killed an attacking Swordsman and retained all 95 HP. The attacker stopped at x=389. The existing wall test only covers autonomous soldiers (`game.mjs:1576–1583`, `1752–1790`; `test/sim.test.mjs`, “nobody fights…”). Preserve command's advertised +40% damage, +18% speed and 30% damage reduction initially; remove this positional exploit before judging those bonuses.

**Counter information is still inaccurate.** `unitNotes` multiplies brace protection by *medium* arrow armour, although Spearmen are heavy. An 18-damage arrow actually deals **1.62 damage: 9%, not the displayed 20%**. A 17-damage sword hit deals 5.61: 33%, not the displayed 55%. `showInspect` also reads base definitions and costs, so upgraded health/reach and Costly Siege prices can disagree with the battle (`src/main.mjs:1533–1560`). A single authoritative combat-query layer should drive both simulation and inspection.

Siege's range advantage is narrow: Mangonel 640 versus tower 600, with Watchmen extending tower reach to 720. “Out-ranges the tower” needs qualification. A range preview and explicit upgraded-tower warning would make siege losses understandable.

Three skirmishes exceeded 30 minutes. All eventually resolved at **38:51, 39:15 and 39:37**. At 30 minutes both fortresses were still untouched in all three; home deposits were empty, but the centre retained 5,748–6,300 gold. Thus the observed problem is **failure to convert field fighting into siege progress**, not simply exhaustion of every mine. In the Recruit/Persian case, player mining stalled at 20,892 between minutes 20 and 25 while miners kept dying. Blindly increasing passive income could prolong this cycle. The [official Stick Empires guide](https://www.stickpage.com/stickempiresguide.shtml) explicitly positions centre-tower reinforcements as an answer to overdefence: a useful prototype precedent.

### 2. Enemy AI: personality, fairness and exploits

Raid, screen, siege and volley plans are a strong foundation. Their production biases, scout messages and regrouping give opponents recognizable intent without requiring a new AI architecture (`src/sim/ai.mjs`, `PLANS`, `followPlan`, `raid`). This fits research identifying tension, fairness and understandable behavior as expectations of strategy opponents ([Gomme and Bartle](https://doi.org/10.1145/3402942.3403018)).

Fairness needs more precise wording. Composition counts refresh every eight seconds, but stance strength, local threats and target positions use current enemy units. The AI avoids inspecting training queues, yet it is not comprehensively limited to delayed scout reports. Difficulty also bundles income multipliers of **0.8/1/1.2/1.45**, miner targets and fortress HP of 3,200–5,000 (`src/data.mjs:440–444`). Explain these advantages and offer equal-economy Veteran tactics.

| Enemy difficulty | Player wins/32 | Unfinished at 30m | Median completed duration |
|---|---:|---:|---:|
| Recruit | 31 | 1 | 4:44 |
| Soldier | 24 | 0 | 5:45 |
| Veteran | 21 | 1 | 7:09 |
| Conqueror | 10 | 1 | 6:21 |

Faction differences dominate some labels: on Veteran, the player won **8/8 against Makuria, 7/8 against outlaws, 4/8 against Romans, 2/8 against Persia**. On Conqueror, Persia won all eight while Makuria lost five. Eight seeds on one map cannot justify a blanket nerf; they do justify a broader faction/map balance matrix. Makuria's lack of siege or crowd damage is a plausible explanation to test, rather than assuming its +25% arrows compensate.

Warnings often announce commitment rather than precede it: raids receive orders immediately before their announcement. Introduce a short visible preparation stage. Also test baiting the threat-driven Defend override and repeated retreats; the current global power estimate does not adequately value firing position, safe mining access or progress toward the enemy walls.

### 3. Campaign, objectives and pacing

Mission variety is substantially improved: cumulative Hold, homeward escorts, rescue, wagon protection, feigned retreat and survival use the lane differently. Six acts and accumulated honours provide manageable replay goals. The historical epilogues are particularly valuable: Dongola's treaty ending is more memorable than another demolished fortress.

**Hero relief too often replaces participation.** With no player commands, battles **4, 6, 9, 10, 12, 15 and 19 were won in all three tested seeds**. Battle 17 also won 3/3, but without completing Hold: Amr's force destroyed the fortress. Battle 4's automatic turnaround is explicitly intentional and tested; repeating that degree of automation across later battles weakens mastery. Keep respectful immortal depictions, but give relief bounded battlefield jobs and leave a final decision to the player (`game.mjs`, `reinforce`, `updateHero`, `damage`).

Objective destruction shortcuts are currently explicit engine policy, not necessarily implementation bugs. Nevertheless, they undermine mission identity. Mark selected objectives as required, particularly where relief can otherwise finish the battle. Battle 15 also awards “Bring all three groups home” when only two have arrived: the honour checks zero losses, while rescue ends at two survivors. One captive remained outside at x=345 in the measured win (`src/honours.mjs`, `escortsLost`; `src/sim/objectives.mjs`, rescue completion).

Pacing oscillates sharply. Under the competent autoplayer, battle 2 lasted 81–108 seconds; battle 3's victories took **9:27–17:49**, followed by battle 4 at 2:11–2:49. Battle 8 won only 2/5 runs, battle 11 3/5, while all five won each later battle. Existing campaign tests stop searching once one seed wins; they establish possibility, not a reliable curve. Shorten the early spear/archer attrition lesson and test ordinary players at these transitions.

### 4. Replayability and progression

Daily seeds, seven-day replay access, four rule presets and cosmetic rewards are appropriately modest infrastructure (`src/challenges.mjs`). Keep them. A seed alone does not reproduce human commands: add optional command logs and a copyable battle receipt before considering public rankings.

Grand Muster is a good reward for the original campaign, but its Forge support is uneven. `FORGE_ARMY` omits elephants, cataphracts and Ghuls. An entirely foreign combat lineup exposes camp projects rather than meaningful troop specialization; mixed lineups can receive broad modifiers with inconsistent coverage and visual badges. In particular, Mail Coats excludes `enemyOnly` Ghuls from its HP effect (`src/data.mjs:348`; `game.mjs`, `spawn`, `applyResearch`). Make scope explicit and consistent.

Last Stand's five sampled autoplayer defeats occurred at waves 10, 10, 11, 11 and 15, suggesting the first Ifrit is a useful milestone. Beyond that, regular wave size caps at 34; escalating budget eventually stops changing ordinary waves. Moreover, the report assumes `current wave - 1` means cleared, although waves spawn on a timer and can overlap. Track actual clearance before tuning endless progression (`waveGroup`, `scripts`; `main.mjs:2274–2295`). “Fully Forged” also rewards buying everything, pulling against the Forge's specialization premise; retain it as an optional curiosity, not the main progression target.

### 5. Feel, visual polish and crowded fights

The viewed battle screenshot shows distinctive silhouettes and convincing painted depth. Keep the animation investment: speed-blended gaits, IK, alternating attacks, 0.22-second hit recoil, ragdolls and sprite-derived fortress collapse already provide considerable feedback (`src/render/rig.mjs`, `effects.mjs`, `fortdamage.mjs`). The opportunity is hierarchy, not simply more effects. [Juice It or Lose It](https://gdcvault.com/play/1016487/Juice-It-or-Lose) demonstrates layered feedback; Ridgefront already has those layers.

In crowds, 46 world units of lane depth accommodate many overlapping soldiers; heroes draw above everyone, while bars, names, status symbols, fire and dust compete overhead. Team foot markers use the same arc shape, differentiated primarily by colour. Emerald player cosmetics nearly match Makurian green. Use distinct friendly/enemy marker shapes, clustered status counts and a clear commanded-unit silhouette. Prioritize escort HP and threats over decorative fire. Prototype brief *local visual* contact emphasis for major commanded hits; avoid freezing the entire simulation.

Camera behavior also needs restraint. Every hero arrival forces a jump toward home, potentially interrupting escort supervision, while every victory initially targets the enemy fortress even when an objective won. Make these focus changes optional and objective-aware (`main.mjs`, `handleUiEvents`, `onBattleEnd`).

### 6. Audio

Procedural Hijaz/Bayati themes, adaptive instrumentation, recorded ambience, alternate takes and synthesis fallbacks give the game unusual identity. Preserve them. Existing compression, event throttles and spatial attenuation are useful; judging timbre or fatigue still requires listening on speakers and headphones.

There is a definite **mixer-routing defect**: music layer reverb sends reach `master` without passing through `musicBus`; wet SFX similarly bypass `sfxBus`. Consequently, category sliders cannot fully silence their category's wet signal, and music ducking misses its reverb (`src/audio.mjs:103–133`, `185–217`, `1198`). Route wet returns through the owning category, consistent with [Web Audio's routing model](https://developer.mozilla.org/en-US/docs/Web/API/AudioNode).

The `voices > 110` overload heuristic is sampled once per event batch and randomly drops minor events; it is not a hard voice budget. Reserve priority for siege threats, miner danger, objective changes and the commanded soldier. Global clang/bow gates can otherwise let a distant event suppress a nearby important one. Add a separate ambience slider and distinct objective-success, objective-danger and raider cues. Music intensity also smooths only once per bar at 6% of the remaining gap: roughly 24 seconds to halve a sudden intensity change at 112 BPM. Test faster musical response (`updateLayers`, `schedule`).

### 7. UI, onboarding and accessibility

Persistent/replayable tips, card inspection, defeat hints and drills are meaningful improvements. However, drills are inside How to Play, and the first battle still exposes six Forge projects alongside economy, orders and personal command. Offer the relevant drill after a matching failure and introduce Forge specialization after the basic attack/shelter loop succeeds.

Touch does not yet have full strategic parity. Field banner placement relies on right-click; cards inspect on hover/focus; cancellation relies on right-click or Shift. Provide an explicit “place banner” action, separate information buttons and visible queue cancellation. The touch field-tap attack flag is also overwritten by `readControls` before the next simulation tick; route it through a latched input request (`main.mjs:2634–2650`, `2826–2839`).

Small-screen CSS makes important concessions: under 520px height it hides card names and miner information, gives cards a 44px minimum and retains a 200px orders block. Eight cards alone need 352px plus gaps. Audit 667×375 and 390×844 layouts; use a scrollable roster and readable labels rather than squeezing every control simultaneously (`src/styles.css:715–741`). This remains a code-based risk, not an observed device failure.

Accessibility has a good start: battle speed, shake strength, weather/gore toggles, labelled buttons and status icons. Missing pieces are action remapping, text/UI scaling, attack toggles and campaign assists. Tab is globally intercepted to cycle soldiers even with Forge UI focused, blocking normal keyboard traversal. CSS reduced motion only affects CSS animation; canvas shake, flashes, particles and camera motion continue. Use one accessibility preset across DOM and canvas, with non-colour allegiance cues and less chatty live regions. These changes follow [Game Accessibility Guidelines](https://gameaccessibilityguidelines.com/full-list/) and Microsoft's [input](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/107) and [multisensory-cue guidance](https://learn.microsoft.com/en-us/xbox/accessibility/xbox-accessibility-guidelines/103).

### 8. Technical quality, performance and saves

The deterministic, DOM-free simulation and dependency-free modules are strong foundations. Tests cover mechanics, assets, objectives, achievements and full matches. Missing regression coverage includes commanded-wall firing, mixer routing, paused rendering, input/focus behavior, objective bypasses and exact displayed damage.

**Pause can grow effects indefinitely.** `battleFrame` renders with dt=0 while paused, but burning units still emit one flame per render; effects cannot age. A no-op-canvas reproduction of the actual render loop generated **3,600 age-zero particles from one burning soldier over 3,600 paused renders** (`renderer.mjs:713–810`; `effects.mjs:385–400`). Gate emission on advancing visual time and impose budgets. Prune visual-state entries for arrivals and withdrawals too; those removals lack the death event that normally deletes `Renderer.vis`.

Synthetic simulation-only stress tests on Node 24.19/Ryzen 7 5800X, with AI disabled and inflated HP, measured p95 fixed-step times of **0.10/0.16/0.28/1.68ms at 60/120/240/480 units**. These exclude canvas, DOM, audio and browser scheduling; they do not establish mobile frame rate. Ordinary sampled skirmishes peaked at 65 units. Profile complete frames before replacing the engine. Nested target/cluster scans warrant attention only where profiling identifies them.

Loading blocks the menu on all scenery sprites and then all maps/fortresses: **65 files, 6.52MB of compressed art**, before ancillary assets. Stage the current map first. Existing ground, smoke and fortress caches already follow [MDN's canvas optimization guidance](https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API/Tutorial/Optimizing_canvas).

Saves silently ignore write failures, accept loosely validated nested data, and offer no export or battle resume. Reset Campaign clears stars but retains honours and other records, allowing earned stars to reappear on the next win. Add schema/version validation, backup/export, clear reset scopes and a visible save-failure notice (`main.mjs:20–54`, `1287–1296`). Gradually extract input, persistence and result logic from the roughly 3,000-line main module; avoid a framework rewrite.

## Prioritized top 15

Effort: **S** localized change; **M** coordinated system work/tuning; **L** substantial infrastructure. Rankings consider player harm and dependency order.

| # | Recommendation | Impact | Effort | Why and specific approach |
|---|---|---|---|---|
| 1 | Close commanded-wall firing | High | S | Reproduced safe Archer kill. Apply the autonomous wall attack restriction in `game.mjs/updateControlled`; preserve retreat movement and test ranged abilities. |
| 2 | Restore agency after relief | High | M | Eight missions won idle 3/3, including objective bypasses. Add required-objective flags in `objectives.mjs`/`destroyFortress`; give relief bounded orders in `data.mjs` and `updateHero`. |
| 3 | Stop paused effects growth | High | S | 3,600 particles retained in the reproduction. Gate visual emission, cap particles and sweep stale `vis` IDs in renderer/effects. |
| 4 | Make inspection authoritative | High | S | Measured 9% arrow damage versus displayed 20%; base costs ignore challenges. Use `defOf`, team modifiers, `costOf` and shared damage queries in `main.mjs`. |
| 5 | Tune difficulty by faction and mission | High | M | Veteran faction results span 2/8–8/8; battle 3 is disproportionately long. Expand seeded tests across maps and simple human-like strategies, then tune data and AI production. |
| 6 | Make long battles converge | High | M | Three matches lasted about 39 minutes with intact forts at 30m. Add AI no-progress detection, protected siege commitments and miner-risk evaluation; trial a telegraphed centre supply objective in skirmish. |
| 7 | Complete touch controls | High | M | Banner, inspect and cancel lack explicit touch routes; tap attacks are overwritten. Add latched actions and dedicated buttons in `main.mjs`/HTML/CSS. |
| 8 | Repair keyboard navigation and remap actions | High | M | Tab hijacking blocks UI traversal. Scope shortcuts by focus/context; centralize action bindings and update hints automatically, following Microsoft's input guidance. |
| 9 | Add readable, reduced-motion presentation | High | M | Colour collisions and canvas motion survive current settings. Add marker shapes, UI/text scaling and canvas motion/flash controls in renderer/settings/CSS. |
| 10 | Protect progress | High | M | Silent storage failures and incomplete reset semantics threaten earned rewards. Add validated versioned saves, export/import and explicit scopes in persistence/UI. |
| 11 | Fix category audio routing | Medium | S | Reverb bypasses sliders. Give music and SFX separate wet returns before their buses in `audio.mjs`; verify zero-volume output. |
| 12 | Prioritize battle information | High | M | Crowds and forced camera jumps obscure objectives. Add escort-focused bars, aggregate status, range previews and optional arrival focus in renderer/main. |
| 13 | Teach from actual mistakes | Medium | M | Existing drills are detached from failure. Recommend them after miner/brace losses; progressively introduce Forge and offer explicit campaign assists with separate records. |
| 14 | Make AI commitments and alerts readable | Medium | M | Raid warning accompanies immediate orders; audio overload randomly drops cues. Add preparation windows in `ai.mjs` and priority audio/event budgets in `audio.mjs`. |
| 15 | Make replay rewards honest and useful | Medium | M | Rescue honours, wave records and foreign Forge coverage disagree with play. Track arrivals/cleared waves explicitly; support Muster units and copyable ruleset/seed/result receipts in meta/challenges/main. |

## Ten quick wins, each scoped under an hour

1. Correct Spearman inspection percentages using its actual armour class.
2. Read current unit definitions and challenge-adjusted costs in `showInspect`.
3. Stop burn/buff particle emission when render dt is zero.
4. Let Tab navigate focused Forge and HUD controls normally.
5. Print exact income and fortress advantages on difficulty cards.
6. Make the tutorial's four-Swordsman trigger match its “five or more” instruction.
7. Label Hold progress explicitly as cumulative seconds.
8. Remove battle 4's stale “above half health” note; its honour uses 45%.
9. Make hero camera jumps an opt-out setting, initially one guarded branch.
10. Clear `progress.honours` with campaign stars and accurately label the reset scope.

These are narrow fixes with a short smoke check, not substitutes for the broader recommendations.

## Things not to do

- **Do not add another faction, act or resource system yet.** Nineteen battles and eight core units already exceed what the current teaching and balance checks reliably support.
- **Do not remove safe income or punish retreat wholesale.** Measured recovery costs are substantial; fix stalled siege conversion before weakening the defender's options.
- **Do not make heroes killable to solve automation.** Bounded roles and required player objectives preserve depiction rules while restoring decisions.
- **Do not add permanent combat-stat grinding.** Cosmetics preserve fair daily comparisons and keep difficulty attributable to decisions.
- **Do not add universal hit-stop, more screen shake or larger particle bursts.** Current feedback is abundant, and paused particles already expose a budget problem.
- **Do not rewrite into a framework, WebGL or multiplayer infrastructure on speculation.** Measure full browser frames and deliver the focused fixes first; public leaderboards additionally need trustworthy replay validation.

The strongest later addition would be a short Muster expedition built around named battlefield decisions—secure the well, cover the crossing, open the breach—with optional Chronicle context. It would reuse Ridgefront's strongest systems while making each victory feel like a particular event.

## Reproduction artifacts

These ran in Codex's scratch folder and were not kept in the repository: [measure.mjs](measure.mjs) / [measurements.json](measurements.json), [probes.mjs](probes.mjs) / [probes.json](probes.json), [technical-probes.mjs](technical-probes.mjs) / [technical-probes.json](technical-probes.json), and [edge-cases.mjs](edge-cases.mjs) / [edge-cases.json](edge-cases.json). Run scripts from this directory. Long-match Conqueror/Roman seed 1 is continued in `technical-probes`; the additional seed 2 in `probes` is not one of the three censored matches.

## Sources

Live sources checked 6 December 2026; external guidance supports design reasoning, not Ridgefront-specific measurements.

- [Sirlin: Slippery Slope and Perpetual Comeback](https://www.sirlin.net/articles/slippery-slope-and-perpetual-comeback) — economy feedback.
- [Gomme and Bartle: Strategy Games—The Components of a Worthy Opponent](https://doi.org/10.1145/3402942.3403018) — player expectations of AI.
- [Official Stick Empires / Stick War 2 guide](https://www.stickpage.com/stickempiresguide.shtml) — genre precedent for global orders, research, defensive economy and stalemate-breaking objectives.
- [Jonasson and Purho: Juice It or Lose It](https://gdcvault.com/play/1016487/Juice-It-or-Lose) — layered game feedback.
- [Game Accessibility Guidelines: full list](https://gameaccessibilityguidelines.com/full-list/) — controls, text, motion and assistance.
- [Microsoft XAG 107: Input](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/107) — remapping, toggles and interface operation.
- [Microsoft XAG 103: Additional channels](https://learn.microsoft.com/en-us/xbox/accessibility/xbox-accessibility-guidelines/103) — non-colour and multisensory cues.
- [MDN: AudioNode](https://developer.mozilla.org/en-US/docs/Web/API/AudioNode) — signal routing.
- [MDN: Optimizing canvas](https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API/Tutorial/Optimizing_canvas) — caching and drawing costs.
- Local primary evidence: requested repository files, `src/honours.mjs`, repository README screenshots and the measurements linked above.
