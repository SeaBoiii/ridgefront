# Ridgefront — Comprehensive Player Critique & Elevation Plan

**Audited Commit:** `e523bad` (`main`, post-Phases 6–9, `phone-and-expansion-polish`, and `beginner-ui`)  
**Methodology:** End-to-end critique from a demanding player's perspective, backed by **24 live rendered screenshots** across desktop (`1280×720`), mobile portrait (`390×844`), and mobile landscape (`844×390`), **full code & asset inspection** (`337` asset files / `23.18 MB`), and **headless Node simulations** (40-battle campaign balance run, 16-trial run, 72-match 6-faction skirmish matrix).

---

## Executive Verdict

### What Already Shines
Ridgefront has rare soul for a browser game. Its **deterministic, zero-library Canvas 2D + Web Audio architecture**, **7th-century historical grounding** (complete with voiced Arabic, Persian, and Greek commander speeches and cited Chronicle biographies), **tactile painterly gouache core art** (Red Wadi, Taurus Snows, Nile Delta, Damascus, Jerusalem), **rebuilt slow-motion Forge drawer**, and **ambitious 8-act, 40-battle scope** already put it far ahead of typical web strategy games.

### Why It Still Falls Short of "All-Time Great"
When played critically from start to finish as an end user — on a standard laptop, on a phone, with a controller, offline, or deep into Acts V–VIII and Skirmish — **six structural ceilings** break immersion and betray the craft underneath:

1. **Silent Showstopper Bugs Beneath the Surface:** Offline PWA mode crashes on boot because two top-level ES modules are missing from `sw.js`. Pressing battle hotkeys while paused still spends gold behind the Pause menu. Battle 1 sends a scripted miner raid while Field School locks the Shelter button until Battle 3. Both Siege and Saddle Mastery Capstones are **soft-locked** in Battle 40 (*Balkh*, the campaign finale) and for playable Byzantine Rome. Four of six Last Stand enemy tech escalations use wrong IDs and do nothing. 1v1 P2P multiplayer hardcodes `'player'` across the Guest HUD and breaks lockstep on train-tray cancel.
2. **Laptop & Mobile HUD Crowding Hides Core Information:** On standard `1280×720` and `1366×768` laptops, **all 8 unit card names vanish for the entire battle** because the Resolve widget pushes cards below `76px` — and the names absurdly pop into view *after* you win when Resolve hides. Keycap badges (`Q/W/E/X/V/R/C/G`) collide directly with button icons/labels. The top-center HUD stack swallows **41% of desktop height and 62% of mobile landscape height**, colliding with battle titles, opening speeches, and side cards. On mobile portrait (`390×844`), the New Game+ War Council header collapses into garbled overlapping text (`DIFFDORTRAMBINET`).
3. **Art & Audio Drift Between Acts I–IV and Expansion Acts V–VIII:** Three incompatible portrait styles sit side by side (`khalid` impasto oil vs. `gregory`/`mahoe` inked comic vs. `ahnaf` glossy fantasy); `fort-carthage.webp` breaks the orthographic rule in 3/4 oblique perspective and shrinks 25% shorter than the player citadel; Skirmish non-Arab player fortresses render **backwards** (gates facing off-screen left); wooden Sapper stakes glow with orange firelight and heat shimmer; programmer-art vector Signal Towers, Ridges, Trenches, and sky-clipping Dromons clash with painterly backdrops; 20v20 fights collapse into unreadable black ink soup; Jerusalem and Carthage sieges play **buzzing garden bees** as ambient audio; and all 40 battles loop one 50-second `A-A-B` track.
4. **Snowball Economy, Inverted Late-Game Climax & Blind AI:** The center Waystation actually delivers **7.80 g/s per miner** (**11.3×** unowned center, not the intended ~3 g/s), deciding skirmishes in one midfield clash. Sappers melt enemy citadels **3.3× faster than Mangonels** (`90.5` vs `27.4` wall DPS). Meanwhile, Battles #34–40 collapse in **2:34–5:07** (including Final Boss *Balkh* in ~5:03!) because the player opens up to **+117% ahead in free gold/units** while the AI drops back to Soldier economy, never fires Resolve orders, never researches Capstones, and never defends Coastal Signal Towers.
5. **Best Meta-Systems Locked Behind a 40-Battle Wall:** Doctrines, Gambits, Custom Lineups, and the entire Veteran Retinue are locked until **after Battle 40**, meaning first-time players play all 40 battles without earning a single veteran — even while Battle 14 introduces Doctrine Vanguard 26 battles early. Achievements and Armoury cosmetics completely ignore Acts V–VIII, Phase 6 units, Phase 7 setpieces, Resolve orders, Capstones, and Trial mastery, and Daily Challenges still ban Phase 6 units.
6. **Direct Command & Input Friction:** Tap-to-attack fires on *release* (adding ~100–140ms sluggishness), `Shift` Parry vs. Dodge is undocumented and lets a commanded unit stun mass-5 Ifrit indefinitely in `0.25×` slow-mo, touch Direct Command hides the unit name/ability cooldown and breaks hold-charge, and gamepads cannot navigate a single menu, modal, or the Forge.

---

## 1. P0 — Critical Bugs, Soft-Locks & Broken Polish

Every item in this section is a verified defect at `HEAD` (`e523bad`) that actively breaks player expectations, progression, or stability.

### 1.1 Progression, Gameplay & Simulation Bugs
| # | Issue | Evidence / Location | Player Impact & Concrete Fix |
|---|---|---|---|
| **P0-1** | **Soft-locked Capstones & broken Tier-1 Forge for Phase 6 units** | `src/data.mjs:428-448`, `src/council.mjs:81`, `src/data.mjs:1300, 1434`, `src/render/rig.mjs:2600, 3160` | `bodkin`/`fire` require `archer`, locking `cap-ironbolts` and `cap-parthian` out of **Battles 35 (Sufetula) and 40 (Balkh, final boss!)** where `archer` isn't in the lineup; Battle 40 loses *both* Siege and Saddle capstone pairs. Playable **Byzantine Rome** has `cataphract` without `lancer`, soft-locking `barding` and `cap-stirrups`. Dead fire-tip rendering in `rig.mjs:2600, 3160` never triggers. **Fix:** Add `horsearcher`/`ballista` to `bodkin` & `fire` (`needs`, `for`, `looks`); add `sapper`/`banner` to `steel`; add `cataphract` (and optionally `horsearcher`) to `barding`. |
| **P0-2** | **Battle 1 scripted miner raid contradicts Field School** | `src/data.mjs:585, 591-592` vs. `src/fieldschool.mjs:10`, `src/main.mjs:4135, 5272` | Battle 1 raids miners at `t=100s` ("to teach sheltering") and awards a star for `"Lose no miners"`, yet Field School **hides `#miners-btn`, blocks `R`, and drops the Shelter tip until Battle 3**. **Fix:** Unlock `shelter` on Battle 1's raid trigger (or move the raid & honour to Battle 3). |
| **P0-3** | **Broken multi-day phase schema in Battles 35 & 40** | `src/data.mjs:1296-1297, 1430-1431` vs. `src/sim/features.mjs:430-441` | Sufetula & Balkh specify `supply` and `msg` (and omit `storm: true`), whereas `updatePhases` reads `next.gold`, `next.sub`, and `next.storm`. All custom phase gold, subtitles, and sandstorm intensity are silently ignored. **Fix:** Rename `supply` → `gold`, `msg` → `sub`, and set `storm: true` on storm phases. |
| **P0-4** | **Last Stand: 4 of 6 enemy tech upgrades are silent typos + `'fiery'` mutator does nothing** | `src/sim/game.mjs:1448-1463` | `techOrder` uses nonexistent IDs `blades`, `fletching`, `steeds`, `pikes` instead of `steel`, `bodkin`, `barding`, `spears` (Waves 6, 12, 18, 21 grant nothing). Wave mutator `'fiery'` is rolled and announced, then has no `if` branch! **Fix:** Correct the 4 tech IDs and implement `'fiery'` (burning hits / bonus fire damage). |
| **P0-5** | **Dead recorded boss speech (`30-foe.mp3`)** | `src/speeches.mjs:189` vs. `src/data.mjs:1113-1117` | `assets/voice/30-foe.mp3` ships in the bundle for `mardanshah` on Battle 30 (*The Elburz Road*), which never spawns `mardanshah`. **Fix:** Spawn `mardanshah` in Battle 30's wave script (or reassign the speech). |
| **P0-6** | **Broken Direct Command mechanics (`horsearcher` charge, `elephant`/`ghul` heavy strike)** | `src/main.mjs:5446`, `src/sim/game.mjs:2502-2522, 3228` | `main.mjs:5446` omits `horsearcher` from `chargeable` (disabling its implemented AP charged shot). `resolveAttack` returns inside `if (def.atk.cleave)` before applying `heavyStrike`, making charged Elephant/Ghul attacks silent no-ops. **Fix:** Add `horsearcher` to `chargeable`; apply `heavyStrike` multiplier/brace-break inside the cleave path. |

### 1.2 UI, Input, PWA & Multiplayer Bugs
| # | Issue | Evidence / Location | Player Impact & Concrete Fix |
|---|---|---|---|
| **P0-7** | **Offline PWA crashes on boot** | `sw.js:5-45, 73`, `scripts/build.mjs:20-23` | `./src/fieldschool.mjs` and `./src/render/text.mjs` (static ES imports) plus 17 UI chrome WebPs (`hud-*.webp`, `order-*.webp`, `forge/header.webp`, `sunscar.webp`) are missing from `CORE_SHELL`. Going offline stalls forever on `"Preparing the battlefield…"`. Also `build.mjs` never hashes `assets/`, leaving updated art/voices permanently stale in cache. **Fix:** Auto-generate `CORE_SHELL` from `src/**/*.mjs` + essential UI assets during build, hash `assets/` into `buildId`, and add `.catch()` offline fallbacks in `sw.js`. |
| **P0-8** | **Pause / Relic / Coach hotkey leak** | `src/main.mjs:5260-5307, 5666` | `train1..8`, `Q/W/E`, `H/J/K`, `R`, `G` run **above** `if (S.paused) return;` (line 5307). Players can spend gold, train troops, trigger Resolve, and open Forge while paused or picking a Relic/reading a Coach card. **Fix:** Gate battle hotkeys immediately on `if (S.paused || S.relicOpen || S.coach) return;` and let `Enter`/`Space`/`Esc` dismiss `#coach`. |
| **P0-9** | **Catastrophic 1v1 P2P Guest HUD bugs + Replay/Lockstep desync on cancel** | `src/main.mjs:2745, 3075, 3706, 4181, 4676, 4858-4882, 5105`, `src/render/renderer.mjs:1428, 2747, 3454` | In 1v1 multiplayer, the Guest (`localTeam() === 'enemy'`) reads Host's pop cap, unit costs, Flank availability, Forge pips/tooltips, alerts, command loss, topbar labels, and minimap Hold line because `'player'` is hardcoded. Worse, right-clicking `#train-tray` (`main.mjs:4676`) calls `S.game.cancel()` directly, bypassing `recordCmd()` and `sendOrRun()`, **desyncing both P2P lockstep and saved replays**. **Fix:** Thread `localTeam()` everywhere in HUD/renderer and route tray cancel through `sendOrRun({ k: 'cancel', type })`. |
| **P0-10** | **Mobile Portrait War Council text collision (`DIFFDORTRAMBINET`)** | Live shot `13_mobile_portrait_campaign.png` (`390×844`) | In Campaign's New Game+ header strip on narrow phones, `DIFFICULTY`, `DOCTRINE`, `GAMBIT`, and `LINEUP` collapse onto identical X coordinates into unreadable garbled text. **Fix:** Stack or wrap `.council-bar` items into a clean 2×2 compact grid or hide summary chips on `<540px` leaving only `"War Council · Change"`. |
| **P0-11** | **Replay bugs (`Esc` modal leak + Pause→Restart cursor corruption)** | `src/main.mjs:2894, 5191-5198, 5770` | Pressing `Esc` with `#modal-replays` open navigates the background screen to Title while leaving the modal stuck on screen. Restarting during a replay reuses the mutated `_replay` object with an advanced cursor. **Fix:** Handle `#modal-replays` in the `Esc` handler; deep-clone or reset `cursor = 0` on replay restart. |
| **P0-12** | **Settings, Keybinds & Menu Logic Bugs** | `src/main.mjs:120, 332, 389, 1320-1368, 2244, 2565-2600` | (a) `ShiftLeft`/`ShiftRight` are in `RESERVED_KEYS`, so rebinding Dodge locks you out of ever rebinding back to Shift. (b) `Reset achievements and Armoury` immediately re-unlocks ~half of them because `progress.stars`/`dailies`/`trials` remain. (c) `Reset campaign progress` leaves War Council & `allControls` unlocked. (d) Chronicle War Map "To battle" calls `startBattle` directly instead of `launchCampaign`, silently stripping Difficulty/Doctrine/Gambit/Veterans. (e) Chronicle mobile `‹ Back` checks `to === 'title'` instead of `collection`, skipping the list. (f) Last Stand `standWavesFor()` omits `carthage` & `khorasan`, showing Outlaws/Ghul/Ifrit wave text for both. **Fix:** Patch all six in one clean sweep. |

### 1.3 Rendering & Audio Engine Bugs
| # | Issue | Evidence / Location | Player Impact & Concrete Fix |
|---|---|---|---|
| **P0-13** | **Wooden Sapper stakes emit firelight & heat shimmer** | `src/render/renderer.mjs:1608-1613, 3127-3133` | Both `drawDynamicLight` and WebGL2 `PostFX` loop over `game.hazards` without skipping `h.kind === 'stakes'`, making wooden spikes glow orange and warp the air. **Fix:** Guard `if (h.kind === 'stakes') continue;` in both loops. |
| **P0-14** | **Dead dynamic lightning** | `src/render/renderer.mjs:3143-3149` vs. `src/render/effects.mjs:541` | `drawDynamicLight` reads `b.pts`, but `Effects.bolt()` writes `b.path` (and uses constant `b.life` instead of remaining life). Lightning never casts ground light. **Fix:** Read `b.path` and `(b.life - b.age) / b.life`. |
| **P0-15** | **Sky horizon detaches on zoom, freezes on shake & thrashes 2400px canvas caches** | `src/render/renderer.mjs:148, 1337-1342, 1661-1684, 3204, 3226, 3302-3325` | Zooming updates `this.effTop` for ground, while `drawSky`, cloud shadows, and mist still read `this.top`, splitting the horizon. Camera shake/rot skips `drawSky`, tearing the horizon seam. Smooth zoom lerps invalidate and reallocate `skyCache` (`2400×1030`) and `gradeCache` **every frame**. **Fix:** Use `this.effTop` consistently, apply dampened shake/rot to sky, cache `skyCache` at base unzoomed size and scale during `drawImage`, and key `gradeCache` only on grade colors at fixed `320×180`. |
| **P0-16** | **Skirmish non-Arab player forts face BACKWARDS + floating Arab banners + bricked-over doors** | `src/render/renderer.mjs:313-316, 1964, 2022-2065, 2213-2254` | Playing as Persia/Rome/Nubia/Carthage/Khorasan renders left-facing enemy fortresses unflipped on the left side — gates face off-screen left while units exit the solid rear tower! `drawCitadelBanners` stamps two floating Arab banners at `fort-player.webp` pixel coordinates right onto foreign forts. Forging *Mud-Brick Ramparts* draws an opaque trapezoid that bricks over every fortress's doorway. **Fix:** Flip non-`fort-player` sprites when `teamId === 'player'`, gate `drawCitadelBanners` strictly to `fort-player.webp`, and cut an arched gate opening in `drawRamparts`. |
| **P0-17** | **Wrong corpse (`ballista` → `catapult`) + wrong mount voice (horses grunt like camels)** | `src/render/renderer.mjs:1171-1172`, `src/audio.mjs:490-495, 1167, 1171` | Destroyed Heavy Ballistae morph into broken Mangonels. `mountVoice()` omits `horsearcher`, ignores `playerFaction`, and isn't passed `e.utype` on `charge`/`gallop`, making Horse Archers and charging Cataphracts grunt like camels. **Fix:** Add a wheeled torsion-frame corpse for `ballista`; pass `utype` + `playerFaction` to `mountVoice()`. |
| **P0-18** | **Subtitle fetch desync + intro drums stepping on speech openings** | `src/main.mjs:5582-5631`, `src/audio.mjs:1730-1735` | `speak()` ticks wall-clock subtitles while `loadVoice()` is still decoding the MP3, then resets audio to `0.0s` without resetting `sh.shown`. Meanwhile `speechDuck(true)` fires two `war_drum` hits (`0.00s`, `0.18s`) straight over `starts[0] = 0.15s` of every voice line. **Fix:** Await `loadVoice()` (with a 1.5s timeout fallback to `speechTiming` + horn cadence) before advancing words, and delay voice playback by `0.25s` after the intro drum roll (or play one pre-roll beat). |

---

## 2. UI, HUD, Controls & Onboarding Critique

### 2.1 In-Battle HUD & Command Dock (Verified Live on `1280×720` & `844×390`)
1. **Unit Card Names Vanish on Standard Laptops (`1280×720` & `1366×768`) Until You Win (`src/styles.css:236, 2055-2078, 2270`; live shots `18`, `20`, `22`, `24`):**
   - At `1280px` and `1366px`, an 8-card lineup alongside Purse (`128px`), Resolve (`166px`), and Orders (`360px`) squeezes each unit card to `70px`–`73px`, tripping `@container (max-width: 76px)` and hiding `.card .name`.
   - New and returning players stare at 8 tiny dark silhouettes (`Swordsman`, `Spearman`, `Sapper`, `Standard-Bearer`, `Mubariz`) with zero text names — until the battle ends, Resolve hides, cards expand to `90px`, and the names magically appear too late!
   - Between `1101px` and `1230px`, cards 7 and 8 silently clip off-screen with no scroll fade (`styles.css:2065` only enables `.cards.more` fade below `1100px`).
   - **Fix:** Reclaim ~95px horizontally by tightening `.orders` (`276px` at `<=1400px`) and turning `.horn` into a compact 3-pill strip (`124px`), drop card gap to `5px`, allow crisp 1-line truncated names down to `60px` (`0.68rem`), and show `.cards.more` scroll affordance at all widths.
2. **Command Button Keycap Badges Collide with Icons & Labels (live shots `10`, `18`, `20`, `22`):**
   - On desktop, the top-right keycap text (`Q`, `W`, `E`, `X`, `V`, `R`, `C`, `G`) sits directly on top of the `Hold`, `Attack`, `Flank`, `Mining`, and `Forge` icons/labels.
   - **Fix:** Give `.tool` a dedicated corner pill (`top: 3px; right: 4px; background: rgba(12,9,18,0.82); padding: 0 4px`) and pad button content slightly left/bottom so keycaps never touch artwork or text.
3. **Top-Center `.hud-stack` Eats 41–62% of the Stage & Collides with Banners/Speeches (`src/styles.css:109-136, 1989, 2276`; live shots `04`, `23`):**
   - Stacking Minimap + up to 6 Status Chips + Objective Strip + Walaja Trap Button + Water Meter vertically in one center column consumes **~242px on 720p** and **~198px on a 390px phone**.
   - In live shot `23_carthage_sufetula.png`, five stacked elements (`Minimap` → `ABDALLAH IN 3:03` → `HOLD` objective bar → `THE ATLAS PASS` title → subtitle) physically collide at the top of `THE ATLAS PASS`.
   - In live shot `04_battle1_speech_and_hud.png`, Battle 1's `THE CARAVAN ROAD` title overlaps directly on top of the `YOUR CAPTAIN` opening speech card, and the Arabic subtitle line has poor contrast against the canyon rock.
   - **Fix:** Split `.hud-stack` — keep Minimap + slim single-row chips at top-center; anchor Objective/Water cleanly under the Player Citadel bar on the left; float the Trap trigger bottom-right above the dock; fade `.hud-stack` cleanly while `.speech.on` is active; never overlap `.announce` with an active speech card (delay opening speech until `.announce` clears, or merge them).
4. **Mobile Landscape Dock Cost/ETA Overlap (live shot `14_mobile_landscape_battle.png`):**
   - At `844×390`, Card #7 (Mangonel) renders cost **`420`** and training ETA **`9s`** directly on top of each other (`49s` smashed together).
   - **Fix:** Either hide ETA on coarse touch cards below `66px` width or stack cost bottom-left and ETA top-right (since keyboard numbers are hidden on touch anyway).
5. **Battle 1 Empty Dock Void & Confusing `"ORDERS"` Button Naming (live shots `04`, `20`):**
   - In Battle 1, Field School hides 6 unit cards and 6 command buttons, leaving a massive ~750px black empty gulf across the middle of the dock. Centering or compacting the dock width dynamically (or displaying subtle carved lock-slots / "Unlocks in Campaign" silhouettes) feels deliberate rather than broken.
   - The bottom-left battlefield pill reads **`ORDERS`** (to inspect mission objectives/honours), directly clashing with the game's own terminology calling `Defend / Hold / Attack` **"Orders"**. Rename the pill **`BRIEF`** or **`HONOURS`**.
6. **Rebuilt Forge Drawer & Unit Inspect Polish (`src/main.mjs:3025, 3072-3124, 3455-3699`; live shots `18`, `19`):**
   - The PR #9 Forge drawer is a huge leap forward, *but* it overlaps the hero relief pill (`AL-AHNAF IN 3:4` gets clipped), requires scrolling past 10+ upgrades before players even discover **Mastery Capstones** exist, doesn't close on clicking the battlefield canvas, doesn't show that `Right-click`/`Delete` cancels queued projects, and doesn't trap/move focus on open.
   - Unit `#inspect` overflows vertically on `720px` screens for units with long notes + Forge chips, while mobile `#card-peek` auto-dismisses after `1800ms` — way too fast to read stats, Beats, and Fears.
   - **Fix:** Add compact Forge section jump-tabs (`Camp | Troops | Capstones`) or pin Capstones prominently with a visual separator; close Forge on canvas click; clamp `#inspect` to a compact 2-column grid; make mobile `#card-peek` tap-to-dismiss instead of a 1.8s timer.

### 2.2 Menus, Screens & Navigation Flows
- **Title Screen (`01_fresh_title.png`, `12_mobile_portrait_title.png`, `src/main.mjs:447`):**
  - On mobile portrait, the footer links (`How to play · Settings · Credits · Cheats`) sit directly over the glittering bright gold deposit with zero backdrop scrim, destroying readability.
  - For a brand-new player, `COLLECTION: 2 found · 0 earned` is cryptic (found *what*?), and `OTHER BATTLES: Multiplayer and replays` is wrong (`Replays` lives in `Collection`, not `Other Battles`, and the counter over-counts by 1).
- **Other Battles Hub (`15_other_battles.png`):**
  - `MULTIPLAYER` promises **"Two players, one link"** — false! The Multiplayer screen (`17_multiplayer.png`) requires a manual two-way copy-paste handshake of two 2,000-character `RFO:`/`RFA:` SDP blocks. Either make it a real shareable URL link (Section 6.3) or change the copy honestly to `"1v1 or Co-op via invite code"`.
  - 5 items in a 2-column grid leave an awkward empty bottom-right slot (either make `Skirmish` full-width hero or add `Practice Drills` / `Replays` to balance 6 tiles). Show today's modifier & completion badge on the `DAILY` tile instead of just `"The Samawa"`.
- **Campaign Screen (`02_fresh_campaign_ftue.png`, `src/styles.css:543-630, 2208-2226`):**
  - On `1280×720`, the sticky `MARCH OUT` footer overlaps `"Win: destroy the outlaw stronghold"` and `"Lose no miners"` behind its gradient fade. Add bottom padding to `#level-detail` equal to the sticky footer height so honours never hide.
  - Once all 8 acts open, `.acts` wraps into 2–3 rows (eating 130–190px), squeezing the battle list to 3–4 visible rows. Turn `.acts` into a clean **single horizontal scrollable rail** with `‹`/`›` arrows, and make locked act unlock requirements readable without desktop hover tooltips.
- **Last Stand Quick-View (`05_last_stand.png`):**
  - `BATTLEFIELD: Red Wadi` has rich painted art, while `BESIEGERS: Sa'alik Outlaws` and `YOUR ARMY: 7 units · Balanced Banner` sit inside huge flat solid-purple boxes (~75% empty dead space), looking half-finished. Give Besiegers a faction crest/commander silhouette painting and Your Army mini rendered unit-card silhouettes!
- **War Council (`16_war_council.png`) & Skirmish (`src/main.mjs:360, 1154`):**
  - War Council's fixed modal height leaves ~300px of blank diamond wallpaper beneath the 3 Difficulty cards. Size modal body to content (`max-height` rather than forced tall `height`) or add a live preview breakdown of what Hard/Doctrine/Gambit changes.
  - Skirmish quick-view forgets to check `lastPlayerFaction !== 'arab'` or custom lineup — silently hiding that you're playing as Sasanian Persia behind the 3 quick tiles.
  - Every menu screen auto-focuses the `.cta` launch button on open (`main.mjs:360`), so pressing `Space`/`Enter` accidentally starts a battle. Focus the panel heading or active selection instead.
- **Multiplayer Screen (`17_multiplayer.png`):**
  - 18 Battlefield thumbnails push `Host army`, `Guest / Foe`, and `Create invite code` completely **below the fold** while the entire right column beneath the status box is empty. Split into clean **Host a Match / Join a Match** tabs (with a compact map selector) so the primary CTA is immediately visible without scrolling.
- **Grand Muster (`index.html:501-523`):**
  - Selecting `3-Battle Expedition` leaves Battlefield, Enemy, and Difficulty selectors interactive even though all three are completely ignored (`main.mjs:1732-1739`). Swap them for the 3-stage Expedition ladder preview.
- **Victory / Defeat Battle Report (`index.html:751-771`, `src/main.mjs:4282-4591`):**
  - `#result-note` mashes up to 6 unrelated messages (epilogue, Iron Medal, unlocks, veterans, achievements) into one unformatted paragraph. Break into scannable pill/list rows.
  - Add `.pinned-actions` so `Next battle` / `Retry` / `Watch replay` never scroll off-screen on 720p or mobile.
  - Add Y-axis scale + dashed enemy line + hover scrubber to the Army Strength chart, and preserve Campaign return context when jumping into a recommended Practice Drill from Defeat.
- **Outdated Copy & Credits (`index.html:420, 534, 624, 636`):**
  - `How to play` still points players to `"the Chronicle on the title screen"` (now in `Collection`).
  - `Credits` and `#war-map` alt-text still stop at Acts I–IV (omitting Alexandria, Isfahan, Carthage, Khorasan art, fortresses, and portraits).

### 2.3 Onboarding & Field School Flow
- **Branching to Act III breaks Field School (`src/fieldschool.mjs:12-17`, `src/main.mjs:61, 412, 468`):**
  - Finishing Act I opens Act II (Battle 5) AND Act III (Battle 12). Clicking Act III dumps **5 controls onto the dock at once**, skips their coach popups, and winning Battle 12 flips `settings.allControls = true`, aborting Field School permanently. Similarly, `MODE_LOCKS.daily` checks `wonBattle(10)` specifically, so clearing all 7 battles of Act III never unlocks Daily Challenges.
  - **Fix:** Base Field School milestones and Daily unlock on **total campaign battles won**, not raw array index, and queue any newly unlocked controls one per battle.
- **Opening Pile-Up in Battle 1:** Brief modal → Title banner → Opening speech at `t=1.2s` → Field Tip at `t=1.5s` creates 3–4 overlapping interrupts in 4 seconds. Consolidate Battle 1's opening into a single atmospheric flow: Brief → Title fades cleanly → Speech plays → First Field Tip enters calmly at `t=6s`.
- **Desktop-Only Copy on Mobile (`src/data.mjs:601, 1514, 1529`):** Briefings and Drills hardcode `(right-click)`, `(R)`, `(W)` even on touch devices. Run `keyText()` / touch-aware strings everywhere.

### 2.4 Direct Command, Touch & Gamepad Ergonomics
- **Eliminate Basic Attack Release Lag (`src/main.mjs:5066, 5358`):** Tap attacks wait for `keyup`/`pointerup` (`140ms`) to distinguish tap vs. hold-charge, adding unmistakable sluggishness. **Fix:** Fire quick melee/arrow attack immediately on `pointerdown`/`keydown` (or after a crisp 60ms threshold) and transition smoothly into a charged power-stance when held, with a visible **Charge Arc** around the unit and on `#command`.
- **Surface Hidden Combat Mechanics (`src/styles.css:2134`, `src/sim/game.mjs:3206-3226`, `index.html:377`):**
  - `Alt` **Slow-Motion (`0.25×`)** is literally invisible (`#focus-btn:not(.on) { display: none; }`) and absent from `How to play`. Make `#focus-btn` always visible (subtle dimmed hourglass icon) in the topbar.
  - **Zero UI explains** that stationary `Shift` = Timed Parry (Stun + 1.6s `+50%` Riposte) while moving `Shift` / double-tap `A`/`D` = Invulnerable Dodge, and `#command` shows **no Parry/Dodge cooldown meter**. Add a 2-pip Dodge/Parry indicator + brief combat move-list inside `#command` and `How to play`.
  - When `V` Flank is disabled because no cavalry exist (or aren't in the lineup), show a brief tooltip explaining why instead of silent greying.
- **Fix Touch Direct Command & Mobile Scroll Traps (`src/styles.css:877, 1040, 1648, 2120`, `src/main.mjs:5170, 5445`):**
  - Stop hiding `.command-title` and `.command-ability` on touch — show compact unit name + radial cooldown sweep directly on the `✦` Ability and `🛡` Parry/Dodge touch buttons.
  - Wire `S.touch.attack` into `holdingAtk` so touch players can actually use charged strikes!
  - Fix the triple nested scroll container on mobile Armoury (`<=640px`), and bump sub-44px touch targets (`.card-anvil`, `.pip`, `.tech-x`, `.war-pin`, `.back`, `.war-region`, `.title-sound .icon-btn`) to `>=44px` hit areas.
- **Complete Gamepad Support (`src/input/gamepad.mjs`, `src/main.mjs:5394-5467`):**
  - Run `gamepad.poll()` across **all screens, modals, and the Forge** (D-pad/stick focus navigation, `A` confirm, `B` back/cancel, `LB`/`RB` tab switch) so controller players aren't immediately trapped on the Title Screen or inside the Forge.
  - Add bindings for **Resolve Orders** (`LT + X/Y/B` or D-pad chord) and **Walaja Trap**, respect `ctlOn()` Field School locks, fix stale button-edge state across mode switches (`gamepad.mjs:66-76`), and display subtle `A/B/X/Y` hints when a gamepad is active.

### 2.5 Accessibility, Contrast & Colorblindness
- **Modal Focus Traps & Keyboard Focus (`index.html:673-810`, `src/styles.css:1058, 1072`):**
  - Trap `Tab` inside every open modal/drawer (`#modal-*`, `#forge`, `#coach`) and apply `inert` to background DOM.
  - Add high-visibility `:focus-visible` outlines to Settings `<input type="range">` and `.segmented` radio pills (both currently have zero keyboard focus cue).
  - Replace invalid nested `<span role="button">` inside `<button>` (`.card-anvil`, `.tech-x`) with proper sibling buttons; add `role="progressbar"` + numeric HP/percentage tooltips to both citadel health bars; downgrade `#announce` from `aria-live="assertive"` to `polite`.
- **WCAG AA Contrast Fixes (`src/styles.css`):**
  - `.war-pin.locked` (`2.06:1` → raise to `>=4.5:1`), `.card.poor .cost` (`~2.9:1` — remove `brightness(0.72)` filter from cost text so players can actually read prices they're saving for!), `.history-card.locked span` (`3.61:1` → brighten to `#a89d8e`), `.tab-btn.selected small` (`4.19:1` → darken ink to `#120c05`).
- **140% Text Scale Resilience:** Change fixed `height` on `.dock` (`128px`), `.tool` (`46px`), `.horn-btn` (`27px`), and `.hud-stack` (`top: 64px`) to `min-height` + CSS custom properties so `140%` text size never clips labels or collides with the minimap.
- **Colorblind & Team-Readability Mode (Currently Absent):**
  - Add Settings → Comfort **"High-Contrast Team Colours"** (Okabe-Ito Blue `#0072B2` vs. Vermilion `#D55E00` override).
  - Give minimap units distinct shapes (player circles vs. enemy triangles/diamonds) and add a notched dark border / striped fill to enemy HP bars instead of relying purely on green vs. red.
  - Auto-shift enemy accent color when the player's Armoury palette collides with the enemy faction hue (`Turquoise` vs. `Khorasan`, `Emerald` vs. `Nubia`, `Carnelian` vs. `Outlaws`/`Rome`, `Indigo` vs. `Persia`).

---

## 3. Visual Direction, Asset Cohesion, Animation & Rendering Craft

### 3.1 Asset Cohesion, Historical Accuracy & Footprint
1. **Unify Three Clashing Portrait Styles + Add a Captain Portrait (`assets/art/portraits/`):**
   - Original Acts I–IV (`khalid`, `rostam`, `vahan`, `khawlah`) use gritty impasto gouache/oil with zero ink outlines. `gregory.webp` and `mahoe.webp` switch to crisp comic pen-ink outlines (`VP8X`), while `ahnaf.webp` looks like glossy neon-blue fantasy oil. Repaint `ahnaf`, `gregory`, and `mahoe` into the authentic impasto gouache style.
   - **Fix portrait-vs-battlefield costume contradictions:** `ahnaf.webp` (white turban, dark brown cloak) is inverted on `HERO_LOOK.ahnaf` (navy turban, cream cloak); `vahan.webp` (crimson cloak, Corinthian bronze helm, bay horse) mismatches `COMMANDER_LOOK.vahan` (gold cloak, conical spangenhelm, black horse); and `Exarch Gregory` wears a **hardcoded crimson helmet plume** (`byzGilded` `#e8343c`) instead of Tyrian purple (`07_chronicle_commander.png`).
   - **Paint `captain.webp`:** `captain` delivers **25 of 98 campaign speeches (25.5%)**, yet falls back to the flat falcon army emblem — looking noticeably cheap next to painted commanders. Give the player's Caravan Captain an authentic back-view impasto portrait matching the "faceless" art direction.
   - **Chronicle Commander Stage Layout (`07_chronicle_commander.png`):** Pairing a lush `400×400` painting next to a massive empty dark rectangle containing a tiny 60px stick figure creates lopsided hierarchy. Render the stick figure at `1.8×` scale on a subtle painted ground strip with unit stats/lore tags filling the frame gracefully.
2. **Fix Fortress Consistency & Proportion (`assets/art/fort-*.webp`):**
   - Repaint **`fort-carthage.webp`** (`1120×653`, 3/4 oblique watercolor) as a **`720px`-tall flat orthographic gouache elevation** matching `fort-roman.webp` so it stops clamping to a squat `250.7px` height (`-25%` vs. player citadel) and swap its lavender banners to match Carthage's crimson-magenta faction accent (`#b8326a`). Match `fort-khorasan.webp`'s banner green to Khorasan's teal accent (`#1fb5a3`).
   - Upgrade fortress destruction overlays (`24_victory_result.png`): replace flat sharp-edged black crack triangles and cartoon fire triangles in `fortdamage.mjs` with ragged masonry rubble edges, rising ember-smoke plumes, and properly masked open archways (preventing the `0.60–0.74` horizontal ruin cut from slicing cleanly across Carthage/Roman archway voids).
3. **Map Backdrops, Props & War Map Fixes (`assets/art/`):**
   - **Blend horizon seams & fix anachronisms:** Soften the artificial razor-straight horizontal dirt cut at ~74% height on `carthage.webp`, `khorasan.webp`, and `isfahan.webp`, and replace anachronistic landmarks (`khorasan.webp`'s 15th-century Timurid turquoise dome/minarets in 651 AD; `isfahan.webp`'s 17th-century Safavid bridge arches in 642 AD) with period-authentic Sasanian/Bactrian mud-brick walls, iwans, and fire-temple towers.
   - **Fix Alexandria Harbor (`alexandria.webp`, `22_alexandria_setpiece.png`):** Stop spawning 420 green grass blades (`renderer.mjs:391`) and olive/cypress orchard trees (`props.mjs:18`) onto a limestone Mediterranean sea-quay! Give Alexandria a dedicated `'harbor'` prop set (stone bollards, amphorae, weathered columns, docked skiffs, coastal palms) and flagstones ground texture.
   - **Ground-blend all 49 scenery props (`props.mjs:134, 171`):** Add the 40 newer props (`hoodoo`, `ruin-arch`, `watchpost`, `datepalms`, etc.) to `BASE` and fix the dead `snow` check (`rock`/`juniper` → `snowrocks`/`snowfir`).
   - **Preserve Emblem Aspect Ratio (`banner.mjs:88`, `renderer.mjs:2236`):** Stop squashing `lion.webp` (`256×160`) by 60% and stretching `oryx.webp` (`191×256`) by 34% into forced squares; add the `'black'` banner shape and fringe tassels to `citadelBannerPath`.
   - **Expand `ui/warmap.webp` (`28°E–54°E` → `5°E–70°E, 16°N–40°N`):** Currently **9 of 40 battles (22.5%)** — all of Ifriqiya, Khorasan, and Dongola — clamp to the map margins, break region zoom, and vanish from the victory route line.
   - **Kill 8.84 MB Startup Preload Bloat (`renderer.mjs:201`):** Stop downloading all 19 maps + 7 forts + 49 props 2.5s after opening the Title Screen. Preload only the current screen + next campaign battle (~1.2 MB), and downscale over-sized `600px` foreground sprites (`papyrus`, `thistle`, `reeds`) to `420px` at build time.

### 3.2 Replace Programmer-Art Vector Setpieces with Cohesive Painted Sprites
In `src/render/features.mjs` and `src/render/renderer.mjs`, Phase 7 setpieces drop abruptly from lush gouache paintings into flat MS-Paint vector geometry:
- **Immediately reuse existing painted props:** Swap the crude 17×14px pentagonal ridge "cairns" (`features.mjs:597`) for existing `assets/art/props/cairn.webp`, and swap the 3-line vector night beacons (`features.mjs:104`) for existing `assets/art/props/brazier.webp`.
- **Paint cohesive WebP sprites for:**
  1. **Coastal Signal Towers** (replacing the flat `#5e554a` grey trapezoid in `features.mjs:821` with weathered limestone Byzantine watchtowers + blazing signal braziers).
  2. **Waystation** (replacing the bare stick-and-plinth in `renderer.mjs:2673` with an actual desert caravan awning, water jars, and faction pennant).
  3. **Earthwork Trenches** (replacing 9 identical straight lines with textured timber palisade stakes, sandbag/earth berm, and splintered breach variants).
  4. **Dromon Fire-Ships** — paint gouache Byzantine galleys AND **render them on the sky/sea parallax plane** (`0.25×` parallax) instead of world-space, so ships stay on the harbor water instead of sailing straight through the Pharos lighthouse and Alexandria city walls when panning!
- **Ridges:** Layer subtle rock grain/brush texture and warm rim shadows onto high-ground escarpments so they integrate seamlessly with the painted terrain.

### 3.3 Combat Readability, Silhouettes & Animation Juice
1. **Solve 20v20 / 30v30 "Black Ink Soup" (`src/data.mjs:15`, `src/render/rig.mjs:288-302`; live shots `20`, `23`):**
   - 40–60 dark `#15120f` stick figures crammed into `LANE_DEPTH = 46` (and chaotic floating clouds of `>>` speed chevrons in `20_direct_command_active.png`) collapse into an unreadable mass.
   - **Fixes:**
     - Widen effective depth separation (`LANE_DEPTH` `46 → 58` with subtle depth scale `0.94–1.05` and subtle warm atmospheric haze between back/front ranks).
     - Extend rim-lighting strokes from torso/head to **shields, helmets, mounts, and weapons**, and add a subtle `0.9px` bright team-tinted outline halo behind densely stacked front-liners (`>10` units in 120px).
     - **De-clutter status badges:** Never stack 7 identical `>>` badges on top of a cavalry blob — aggregate squad buffs (charge/rally/banner aura) into clean subtle ground speed-lines or a single banner-ring shimmer instead of floating icon clouds.
2. **Fix Confusable Unit Silhouettes (`src/render/rig.mjs`):**
   - **`mubariz` vs. `blade`:** Stop sharing `bladeRig`! Give Mubarizun a distinct duel stance, twin flowing helmet streamers, an off-hand round buckler, and **replace the hardcoded enemy-red `#a3242a` sash (`rig.mjs:1140`) with the unit's actual team accent color**.
   - **`cataphract` vs. `lancer`:** Currently **100% pixel-identical** on Persian and Khorasan factions! Scale Cataphracts to `1.12×`, give them a heavier destrier horse silhouette, full metallic chamfron + plumed horse crest, and gilded lamellar cape.
   - **Team-color visibility on neutral gear:** Paint bold team-colored heraldic chevrons/rims onto **Sapper mantlets**, **Persian wicker shields**, and **Nubian cowhide shields**; make **Standard-Bearer** fly the player's actual customized Armoury banner shape & emblem instead of a generic gold diamond (`rig.mjs:1338`).
   - **Fix Horse Archer Parthian Shot anatomy (`rig.mjs:2518`):** Keep the fleeing horse facing forward while **twisting only the rider's upper torso 180°** to shoot backwards — never hard-flipping the entire rig in 1 frame so the rider sits backwards over the rump! Enlarge the slung composite bow-case + feathered steppe cap for instant silhouette recognition.
3. **Add Missing Animation Polish & Tactile Combat Juice:**
   - **0.09s Pose Cross-Fade (`rig.mjs`):** Interpolate joint angles smoothly across `idle/walk ↔ atk ↔ brace ↔ stun` transitions to eliminate 1-frame joint popping.
   - **Foot-Soldier Knockback & Stun Poses (`rig.mjs`):** Animate `u.kb` (leaning heel-skid + dust plumes) and `u.stun` (hunched stagger, lowered weapon) so soldiers hurled by elephants/cavalry stop sliding across sand standing rigidly upright.
   - **Broader Micro-Hitstop (`35–55ms`):** Trigger brief impact freeze-frames on cavalry lance charges, War Elephant slams, Ballista skewers, Mubariz lunges, and spear impales (not just direct-commanded hits).
   - **Weapon & Projectile Trails:** Add subtle 24px wind-wisps on regular arrows (currently nearly invisible over desert sand), tapered velocity-alpha slash arcs restricted to the active swing frames (not slow windup), and wire `vis.tip` on `drawWarlord` (giving the flaming Ifrit a blazing fire-blade arc!), plus trails for lances, spears, and Sapper mattocks.
   - **Gear-Preserving Ragdolls (`effects.mjs:109`, `renderer.mjs:78`):** Keep a fallen soldier's helmet/turban and shield attached during ragdoll tumble instead of stripping every warrior naked to a stick dot; add `mubariz`, `guard`, and `rider` to `WEAPON_DROP`.
4. **Fix WebGL2 PostFX Ordering & Aesthetics (`src/render/postfx.mjs`, `src/render/renderer.mjs:1603-1636`):**
   - **Run PostFX BEFORE world-space UI** (separate lightweight 2D HUD canvas or post-shader draw pass) so bloom, heat shimmer, and chromatic aberration stop blurring health bars, damage numbers, and hero name tags.
   - Replace `floor(uTime * 12.0)` boiling digital TV noise (`postfx.mjs:83`) with subtle **world-anchored gouache paper tooth**.
   - Replace the single-pass 9-tap box bloom (`uTexel * 3.2`, which blooms snow/clouds and shrinks at DPR=2) with a true half/quarter-res thresholded Gaussian bloom pass (or skip full `texSubImage2D` upload on low/auto DPR when no fire/lightning is active to eliminate the 33 MB/frame CPU→GPU stall).

---

## 4. Audio, Voice Acting & Musical Identity Critique

### 4.1 Mixing, Voices & Delivery (`src/audio.mjs`, `src/voice-manifest.mjs`, `src/speeches.mjs`)
- **Clean Up the Mix:**
  - Low-pass filter the `2.4s` convolver IR (`~3.2kHz` exponential HF damping) and drop `musicSend` multiplier (`audio.mjs:358`) from `2.0` to `0.95` to stop metallic reverb wash on zurna/qanun.
  - Duck battle SFX (`sDuck`) deeper during speeches (`0.55 → 0.28`) and replace/soften the synthetic white-noise hiss of `crowdGain` (`250-274`) so commander voices cut through cinematically.
  - Track music/brass oscillators in `this.voices` (or pool/limit voices) to prevent polyphony spikes during intense 16th-note runs.
- **Voice Casting & Coverage Gaps:**
  - **Record missing boss lines** for **King Qalidurut** (Battle 19 *Dongola* — currently leaving all of Makurian Nubia voiceless!), **Khurrazad** (Battle 28 *Hulwan Pass*), and **Jabalah** (Battle 12 *Yarmouk*).
  - **Diversify reused TTS voices:** 5 major Arab commanders share `Youssef` (`amr` and `abdallah` sound identical across back-to-back Battles 34→35), and `Giorgos` voices consecutive Egyptian bosses (`george` → `theodoreEgypt`). Distinct pitch/formant profiles or additional Fish Audio voice IDs will give heroes memorable identities.
  - **Re-align the 29 linearly-interpolated subtitle timing tables** (`VOICED`) using forced alignment (Whisper/Montreal Forced Aligner) so subtitles match actual spoken cadence, and either record 3 real Arabic/crowd war-roar MP3s or remove the dead `VOICED.roars` branch (`main.mjs:5652`).

### 4.2 Tactile Unit & Event SFX
- **Give Phase 6 & Phase 7 Signature Audio Identity (`src/audio.mjs:812-1244`):**
  - **Ballista:** Replace sped-up catapult twang + triangle beep with a taut torsion-skein snap, heavy iron-bolt zip, and armor-piercing crunch.
  - **Sapper:** Add melee mattock swing SFX (`sapper` & `banner` currently have **zero melee swing audio!**), earth-digging/mallet-pounding stake planting, and splintering timber on stake impale.
  - **Horse Archer:** Un-throttle Parthian Shot so all 3 rapid arrows produce a crisp staccato triple-twang over galloping hooves.
  - **Resolve Orders:** Stop reusing the lone `war_horn_1.mp3` across 9 unrelated events; layer a 12-bow mass volley + sky-whoosh for *Arrow Storm* (`barrage`), and add booming gate doors + hoofbeats/war-cry tailored to your Doctrine for *Vanguard*.
  - **Greek Fire Ships & Trenches:** Add a naval warning bell + pressurized siphon hiss + liquid-fire roar + seawater steam sizzle for `coast` volleys; replace falling stone masonry (`wall_collapse_1.mp3`) with timber-splinter cracking on `trenchBreached`.
- **Break Sample Fatigue & Silence:**
  - Expand the **12 single-take SFX groups** (`war_horn`, `horse_gallop`, `horse_neigh`, `elephant_trumpet`, `catapult_launch`, `spear_thrust`, `arrow_flyby`, `fire_whoosh`, `fire_crackle`, `gate_impact`, `wall_collapse`, `crowd_cheer`) to 3–4 variations each.
  - Add audio cues for high-emotion silent events — especially **`veteranFallen`** (a mournful single ney breath + low frame-drum toll so losing a ★★★ veteran hits emotionally!), `relicApplied`, `nightfall`, `firePatch`, and battlefield `stance` orders.

### 4.3 Music Variety & Biome Ambience
- **End 50-Second Loop Fatigue Across 40 Battles (`src/audio.mjs:42-165, 1800-1878`):**
  - Add a **C-section bridge** (making `A-A-B-C` ~75–85s), a **dedicated Boss combat ostinato** (low brass/naqqara pulse when a boss is live), and **multi-day `battlePhase` key/tempo shifts** for epic battles like Yarmouk, Qadisiyyah, Sufetula, and Balkh.
  - **Give Khorasan & Carthage their own themes:** Currently `Khorasan` triggers `scale === PENTA` and literally plays **Makurian Nubia's exact melody & oud ostinato**, while `Carthage` clones Byzantium 1 semitone lower! Compose a Central Asian Bayati-Shur/Dorian Silk Road motif for Khorasan and a distinct North African/Punic percussion-driven motif for Carthage.
  - Expand the 22.8s menu loop with an alternate quiet oud/ney variation for Chronicle & Armoury.
- **Fix Mismatched Ambience Loops (`audio.mjs:16-23`, `assets/audio/CREDITS.md`):**
  - Replace `amb-orchard.mp3` (literally **`Bees in our paradise bush.wav`**) on **Jerusalem, Damascus, and Carthage** with tense besieged-city/Mediterranean hillside wind.
  - Add **`amb-coast.mp3`** (Mediterranean surf, gull calls, creaking timber) for **Alexandria** and **Tripoli** (currently freshwater river babble) and **`amb-night.mp3`** (crickets, distant wind, crackling embers) for **night battles** (currently daytime desert wind). Extend loops from ~12–16s to 30–45s so seams disappear.

---

## 5. Core Gameplay, Balance, AI & Strategic Depth

### 5.1 Economy Snowball & Pop-Cap Tension (`src/sim/game.mjs`)
1. **Defuse the Center Waystation 11.3× Gold Bomb (`game.mjs:310-314, 1692-1723, 3379, 3415`):**
   - Because `waystation.x === mines[2].x`, miners walk only 26px per trip and harvest **`7.80 g/s` each** (nearly 3× home mine rate), producing **+115% gold in 60s** plus **`+0.9 Resolve/s`**. Whoever wins the first midfield clash snowballs effortlessly.
   - **Fix:** Offset the Waystation drop-off `160–200px` from the center vein (or cap Waystation haul rate) to match the commented design target of **`~3.0–3.5 g/s` per miner**, and trim Waystation Resolve trickle from `0.9/s` to `0.45/s`.
2. **Make Comebacks & Late-Game Gold Meaningful:**
   - Soften `Siege Hour`'s `safeIncome` penalty (`0.5× / 0.2×` currently punishes the pinned defender instead of breaking stalemates — keep wall vulnerability scaling without starving sheltered miners to zero).
   - **Close the `vanguard` Pop-Cap Exploit (`game.mjs:661`):** Vanguard units spawn with `scripted = true`, letting players stack past `42` pop indefinitely. Allow Vanguard to temporarily exceed pop cap by up to `+6` ("Reinforcements") rather than unlimited stacking, or convert excess late-game gold into a **repeatable Forge "War Bonds / Fort Repair / Reinforce" sink** once pop-capped so players aren't floating 3,000+ useless gold.

### 5.2 Unit Roster Rebalance & Counter-Triangle Integrity (`src/data.mjs`, `src/sim/game.mjs`)
| Unit | Current Diagnosis | Concrete Rebalance |
|---|---|---|
| **`mubariz`** | **Overpowered S-tier:** `37.5 DPS` (`75` vs bosses), `medium` armor dodges archer bonus, auto `lunge` (`3×`/`6×`), beats its supposed cavalry counter. | Tune attack CD `0.80s → 0.94s` (or base dmg `30 → 25`), lower `duel` bonus `2.0× → 1.65×`, and give `lancer`/`cataphract` charge bonus resistance against Mubariz lunge. |
| **`banner`** | **2× Stacking Exploit:** Unlimited AoE `+25 HP` combat heal every 15s + second surviving Banner completely negates death morale-shock. | Add a `10s` per-unit Banner-heal cooldown (preventing multi-banner heal stacking) and fire a reduced morale shock on *any* Banner death unless an immortal Hero is within aura range. |
| **`sapper`** | **Citadel Shredder:** `DAMAGE.crush.building (1.9) × siegeWall (2.5) = 4.75×` → **`90.5 wall DPS`** (**3.3× Mangonel's `27.4`**!), invalidating siege engines. | Split multiplier: keep **`2.5×` vs. Trenches/Earthworks**, reduce **`siegeWall` vs. Citadels to `1.35×`** (~48 wall DPS at melee risk) so Mangonels and Ballistae remain the premier fortress breakers. |
| **`ballista`** | **Range & Anti-Armor Contradiction:** Range `590` is **10px shorter than `TURRET_RANGE` (`600`)**, and `pierce.heavy (0.45) × vsHeavy (1.5) = 0.675×` tickles Shields (`33 dmg` braced). | Raise range **`590 → 630`** (actually outranging base towers!), and switch Ballista bolts to an armor-piercing damage curve (`>=1.0×` vs. heavy armor + partial brace-pierce) so they truly fulfill their *"shreds Cataphracts, Elephants, Ghuls & heavy shields"* fantasy. |
| **`horsearcher`** | **Under-tuned + Awkward Blink:** Low `3.8 DPS/100g`, range `320` outranged by Archers (`400`) & Elephants (`380`); `parthian` teleports 85px instantaneously. | Bump range **`320 → 355`**, bump arrow dmg `+15%` (or slight armor-pierce on Parthian volley), and turn Parthian Shot into a **smooth 0.35s high-speed gallop-back** with 3 angled arrows instead of an instant teleport blink. |
| **`elephant`** | **Self-Sabotage Liability:** Countered by 4 unit classes + zero Forge upgrades + panic stampede tramples your own army. | Slow `panicMeter` buildup `-30%`, reduce friendly trample damage by `50%` (push/scatter rather than slaughter your own archers), and let `armor` / `barding` apply cleanly to Elephants. |
| **Auto-Ability Asymmetry** | Only 5 units (`storm`, `mubariz`, `sapper`, `banner`, `horsearcher`) auto-cast abilities; core units (`blade`, `archer`, `lancer`, `catapult`, `ballista`) never do. | Let veteran/forged core units (or all units on longer AI CDs, e.g., `1.6×` manual CD) occasionally weave signature abilities (e.g., Archer Volley against clumps, Blade Whirl when surrounded) so core troops stay exciting beside Phase 6 units. |

### 5.3 Direct Command Balance & Skill Ceiling (`src/sim/game.mjs`)
- **Stop Boss Parry Cheese (`game.mjs:1053, 3219`):** Currently a stationary `Shift` parry fully blocks Mangonel boulders and War Elephant stomps and applies an unscaled `0.65s` stun to mass-5 Ifrit (made effortless by `0.25×` slow-mo). **Fix:** Divide parry stun by `src.def.mass` (bosses take a brief `0.15s` stagger, not full attack-cancel lockdown); make unblockable heavy crush attacks (`elephant` stomp, `catapult` boulder, `warlord` cleave) deal chip damage / require **Dodge** instead of Parry (with a crisp red-flash telegraph!); scale Dodge dash speed/distance by unit agility so 40 px/s Catapults and Elephants can't teleport-dash at `310 px/s`.
- **Fix Keyboard-Only Aim & `minRange` Frustrations (`game.mjs:2495, 3257, 3279-3280, 3323`):**
  - Let keyboard-only `storm` (Naffat) auto-lock the nearest enemy in range instead of defaulting blindly to `198px` and fizzling past melee enemies at `50px`.
  - Enforce `minRange` cleanly on `catapult`/`ballista` abilities (or clamp fire point to `minRange` with a brief visual arc instead of silently eating shots).
  - Keep `horsearcher` firing forward toward enemies when kiting left with `A` + `Space` (auto-facing nearest enemy unless explicitly cursor-aiming behind).

### 5.4 Doctrines, Gambits & Playable Faction Balance (`src/council.mjs`, `src/sim/game.mjs`)
- **Fix `siege` Doctrine & Copy Drift:** Wire the promised `+20%` blast radius into `lightning` (`150 → 180`, fire patch `44 → 53`) and `updateStorms` (`62 → 74`). Document every actual Doctrine bonus (including `ballista`, `sapper`, `banner`, `horsearcher`, and `oasis` fort heal) transparently in `council.mjs`. Rebalance Vanguard spawns (`siege` 720g down to ~560g parity).
- **Rebalance Gambits:** Tone down `forcedMarch` (currently a `+420g` net swing at `t=0` that even spawns disallowed Lancers — adjust to `-240g` for 2 starting units drawn from `allowed`, or 1 Lancer + 1 Swordsman). Fix `nightSabotage` so it never hurts non-`destroy` missions (e.g., instead of permanent enemy `+12% income`, delay enemy first wave / reduce enemy starting garrison and cost `-100g` player start).
- **Fix Playable Faction Parity (Headless 72-Match Benchmark: Arab 75% → Persia 25%, Nubia 33%):**
  - **Sasanian Persia (25% — worst):** Add a real faction passive (**Savaran & Elephant Corps:** `-40%` elephant panic gain, `+15%` elephant/cataphract HP or `-10%` heavy cost) and give Persia `banner` or `sapper`.
  - **Makurian Nubia (33% — only 7 slots, zero siege/anti-armor):** Give Nubia an **8th slot** (`ballista` or `catapult`, or a unique **Kushite Fire-Archer / Heavy Ram** perk) and let Nubian archers deal bonus armor-pierce (`+25%` vs. heavy) so they aren't soft-countered to 9% damage by braced shields.
  - **Byzantine Rome (58%, zero passive):** Add a defensive passive (**Skoutatoi Discipline:** `+15%` braced damage reduction & `+10%` tower/fort durability) alongside unblocking `cap-stirrups`.
  - **Exarchate of Carthage (42%):** Give playable Carthage `cataphract` (matching its campaign/Last Stand identity!).
  - **Sogdian Coalition (50%):** Give Khorasan slight bonus wall/trench damage on Ballistae or add `sapper` so `trench` maps don't stall them.

### 5.5 Enemy AI Intelligence & Closing Exploits (`src/sim/ai.mjs`)
Elevate `AIController` from reactive script-following to a genuinely cunning opponent across 8 targeted upgrades:
1. **Cast Resolve Orders:** Allow `soldier+` AI to trigger `rally` (when shaken or clashing), `barrage` (on dense player blobs), and `vanguard` (at 100 Resolve) with clear horn telegraphs.
2. **Research Tier-2 Capstones:** Switch `pickResearch` (`ai.mjs:559`) from `RESEARCH` to `ALL_RESEARCH` so Veteran/Warlord AI builds real late-game power spikes.
3. **Defend & Recapture Coastal Signal Towers:** Remove the `this.id === 'player'` lock (`ai.mjs:233`) and allow enemies to recapture flipped towers in `features.mjs:468` (making *Alexandria* and *Tripoli* true tug-of-war battles!).
4. **Stop `followPlan` from Abandoning Ridges & Waystations (`ai.mjs:228-241`):** Let empire AI contest Waystations and High-Ground Ridges cleanly, and push Ridge hold lines `+90px` forward so AI archers actually stand *on* the crest instead of behind it.
5. **Give Carthage (`flank`) & Khorasan (`steppe`) Real AI Personalities (`ai.mjs:456-487`):** Call `raidCavalry()` on flank openings for Carthage, and add hit-and-run Horse Archer kiting + Ballista screen spacing for Khorasan.
6. **Target Priority & Formation Smarts:** Give enemy `archer`/`horsearcher` targeting weight against exposed `banner` (Standard-Bearers); switch AI to `loose` formation against `ballista` lines (not just `storm + catapult`); add `sapper` to enemy siege-heavy factions on trench maps.
7. **Close Classic Exploits:** Cap Forge saving pauses (`141-157`) when midfield is contested; allow cancelling expensive plans (`elephant`/`ballista`) whenever enemy units cross midfield (not just `<650px` from fort); shelter miners whenever *any* miner takes damage regardless of global `myPower`; replace the suicidal 18-second `regroup` back-turn (`186-204`) with a fighting withdrawal (ranged & slow siege hold fire / retreat behind fresh spears rather than exposing backs for `+25%` flanking slaughter).

### 5.6 40-Battle Campaign Pacing, Climax & Trial Redesign (`src/data.mjs`, `src/trials.mjs`)
- **Fix the Inverted Late-Game Curve (Battles #33–40):**
  - Headless benchmarks prove Acts VII–VIII are dramatically easier than Acts III–IV (`34 Tripoli` 2:34, `35 Sufetula` 3:50, `38 Merv` 3:42, **`40 Balkh` Final Boss 5:03** — 100% blind autoplayer winrate!).
  - **Fix:** Cut player starting gold & free unit handouts in Battles 34–40 by **30–40%** (no more `+117%` player lead at `t=0`), keep enemy difficulty at `veteran`/`warlord` (`incomeMult: 1.15–1.35`, never dropping back to `soldier 0.5–1.0` in Act VII–VIII!), delay hero relief arrivals by `45–75s` (or scale enemy counter-waves alongside them), and fix the Battles 35 & 40 phase schema so the climax feels like a 7–10 minute epic!
- **Reduce Mission & Map Monotony:**
  - **55% of campaign battles (`22/40`)** are plain `destroy`, and consecutive missions repeat the exact same map (`cinder` 3× in a row in Act IV; `nile` 3× in a row in Act VI; `alexandria` coast twice in 3 battles).
  - Diversify Acts VII–VIII with richer objective twists (e.g., Battle 30 *Elburz Road* → true `chains` liberation objective; Battle 34 *Tripoli* → timed naval-tower seizure before fleet landing; Battle 37 *Rayy* → earthwork breach race; Battle 39 *Oxus* → crossing escort/bridgehead hold) and vary lighting/weather/props across reused maps (dawn, dusk, rain, sandstorm).
- **Tighten the 16 Act Trials (`src/trials.mjs`):**
  - Currently a blind autoplayer beats **12 of 16 trials** (including Final `heroic-8` Balkh in 5:27!).
  - Fix **`challenge-7` (`Iron Tide`)** which bans nonexistent `storm` on Level 34 (change to `without: ['catapult', 'ballista']` or a cavalry-less infantry siege); replace duplicated `noForge` / `without: ['catapult', 'storm']` rules with fresh tactical puzzles (e.g., *Steppe Skirmish*: Horse Archers + Lancers only; *No Resolve Orders*; *Forced Gambit*; *Sapper & Shield Breach*); ease `heroic-1` beacon douse (`3s → 4s`) so it's tense rather than stall-prone; and tighten `heroic-2`, `heroic-8`, and `challenge-8` to earn their prestige.

---

## 6. Meta-Progression, Replayability, Multiplayer & Historical Craft

### 6.1 Progressive War Council & Reimagined Veteran Retinue (`src/council.mjs`, `src/main.mjs`)
- **Stop Locking War Council Behind Battle 40 (`main.mjs:497`):** Players should experience Doctrines and Veterans *during* their 40-battle journey, not only if they decide to replay all 40 levels afterwards!
  - **Proposed Progressive Unlock Ladder:**
    - **Battle 1:** Difficulty (`Story | Normal | Hard`).
    - **After Act I (4 battles):** **Veteran Retinue** opens so early survivors carry emotional weight across Acts II–VIII!
    - **At Act III / Battle 10–12 (alongside War Horn):** **Doctrines** open right before Battle 14 introduces Doctrine Vanguard.
    - **After Act IV (Core Campaign cleared):** **Gambits** & **Custom 7-Slot Campaign Lineup** unlock for Acts V–VIII and replay mastery.
- **Make Veterans Fun Instead of Stressful (`council.mjs:148-195`):**
  - Expand Retinue roster from **3 → 6 slots** (deploy up to 3–4 per battle) and add a **Bench / Rest** toggle so players aren't forced to march a prized ★★★ veteran into a lethal suicide mission.
  - **Fix silent eviction (`council.mjs:189`):** Never delete a benched or low-kill veteran silently; open a simple *"Promote / Keep"* choice or promote into open slots.
  - **Fix Defeat perma-death:** Don't permanently erase veterans on a failed attempt (or gate perma-death behind an optional "Ironman Retinue" toggle).
  - **Award Vet XP beyond raw kills:** Promote `shield` (damage blocked/absorbed), `banner` (allies healed/rallied), and `sapper` (walls/trenches breached) alongside kills so tanks and supports can earn honours too!

### 6.2 Achievements, Armoury, Daily Challenges & Last Stand (`src/meta.mjs`, `src/challenges.mjs`)
- **Modernize Achievements & Armoury (`21` → `~38` Feats):**
  - Fix **`farroads`** text vs. code contradiction (`meta.mjs:73, 143` — split into *Eastern & Nile Campaigns* for Acts V–VI and *Edge of the World* for Acts VII–VIII + *Forty Banners* for all 40 battles!).
  - Fix **`forged`** (`meta.mjs:117`) so Capstones don't let you skip Tier-1 upgrades.
  - Update **`fronts`** (`meta.mjs:66`) to track all 6 empires (or add *Six Banners* for defeating every empire + *World Commander* for winning Skirmishes *as* each playable faction).
  - Add achievements & themed **Armoury cosmetics** (Tyrian Purple / Carthage Sunburst, Silk Road Jade / Composite Bow, Sogdian Royal Crest, Gilded Mount Coat) for: **Act VII & Act VIII completion**, **Phase 6 mastery** (breach 5 trenches with Sappers, pierce 3+ foes with one Ballista bolt, win with Horse Archers, heal/rally with Standard-Bearers), **Phase 7 setpieces** (capture both Alexandria towers without losing a fort section), **Resolve & Capstone mastery**, **8 & 16 Trials cleared**, and **Full Iron Campaign** (all 40 on Hard).
  - Add subtle ground shadows beneath the Armoury unit preview (`06_armoury.png`) and widen `"Crossed swords"` swatch padding so 2-line labels don't touch the border.
- **Upgrade Daily Challenges (`src/challenges.mjs`, `src/main.mjs:1314`) & Grand Muster:**
  - Include **Phase 6 units** in Daily Challenge lineups; fix `nocav` to ban `horsearcher` too and `costly` to double `ballista` & `sapper`; roll **environmental features** (`ridge`, `trench`, `mud`, `coast`, `phases`, `night`), rotating **playable factions/Doctrines**, and occasional **`warlord`** challenge days.
  - Expand Grand Muster's 3-Battle Expedition (`main.mjs:1645`) to rotate all **6 empires** (including Nubia, Carthage, and Khorasan).
- **Fix Last Stand Late-Game Scaling & Relics (`src/sim/game.mjs:675-712, 1437-1476`):**
  - After Wave 19's 44-unit cap (`game.mjs:1744`), scale wave HP/damage gradually (`+6%` per wave) alongside the fixed tech order & `'fiery'` mutator so endless waves keep escalating.
  - Rebalance Relics: buff `gildedPicks` (e.g., `+25%` Spoils + passive gold trickle so it helps even at pop cap) and `boilingOil` (turn tower arrows into **AoE splashing fire pots** against 44-unit waves!), spawn `cataphracts` with `scripted: true` (preventing `36/30` queue lock), and cap `masons` multiplicative fort HP scaling (`+300` flat or diminishing returns).

### 6.3 Frictionless P2P Multiplayer & Replay Upgrades (`src/net/rtc.mjs`, `src/main.mjs:5751-5958`)
- **Eliminate 3,000-Character SDP Walls:**
  - Strip unused SDP lines + compress with built-in **`CompressionStream('deflate-raw')`** (shrinking invite codes by ~65–75%).
  - Support **`#join=RFO:...` shareable URL links** + `navigator.share()` + explicit **"Paste from Clipboard"** button + fallback select-all UI when `navigator.clipboard` fails.
  - Split Host and Guest into a clean **2-tab, numbered 3-step wizard** (`1. Pick settings & copy link → 2. Friend sends reply code → 3. Fight`), add a **15-second ICE timeout + Cancel button** (fixing the infinite `"Connecting to peer…"` hang in `rtc.mjs:47, 117`), document optional custom TURN/relay config for strict mobile/symmetric NAT, fix Co-op dropdown labels (include `Imperial Coalition`), add Lineup/Doctrine selection, and show a graceful **"Peer Disconnected — Save Replay / Return to Menu"** modal instead of freezing on `"Waiting for peer…"`.
- **Upgrade Battle Replays:** Make `.replay-track` interactive (click/drag to scrub via fast headless replay re-sim from seed), wire `Space` to play/pause, return cleanly to `#modal-replays` on exit, raise/compress the 48KB save cap, and include `ridgefront.replays` inside Save Backup Export.

### 6.4 Historical & Narrative Integrity (`src/history.mjs`, `src/data.mjs`, `src/speeches.mjs`)
- **Fix Commander Anachronisms:** Replace `george` ("George of Babylon", 641 Egypt) in Battle 25 (*Jerusalem*, 637) with a distinct Jerusalem garrison commander (e.g., *Patriarch Sophronius's Captain* / *Dux of Jerusalem*), and add a separate `UNITS.theodoreEgypt` entry so Battles 31–32 stop spawning Heraclius's Syrian brother (explicitly warned against by `history.mjs:587`!).
- **Fix Copy-Pasted Academic Source URLs (`src/history.mjs:752, 780`):** Fix `gregory`'s Walter Kaegi citation (currently linking to Hugh Kennedy's Google Books ID) and `mahoe`'s Al-Tabari Vol. XV citation (currently linking to Morony's Iranica article).
- **Close Broken Chronicle Links:** Add missing `BATTLES` entries for `fihl`, `jerusalem`, `samawa`, `elburz`, `atlas` (and `oasis` if intended); link `amr` to `barqa`/`tripoli`, `abdallah-sad` to `sufetula`, `khurrazad` to `hulwan`; add `carthage` & `khorasan` to `STAGE_ART` (`main.mjs:2369`); sort Battle 28's out-of-order `t: 220` / `t: 200` script entries (`data.mjs:1044`); and align Act IV (*The Ifrit* mythic epilogue) consistently between Campaign order and Chronicle Timeline.

---

## 7. Technical Performance, Persistence & Architecture Polish

| Area | Current Bottleneck | Concrete Optimization |
|---|---|---|
| **60Hz `incomeLog.shift()` Churn** | `src/main.mjs:4733-4735` pushes every tick (~1,800 entries) and runs `Array.shift()` 60×/sec (~108,000 element shifts/sec!). | Sample once per `0.5s` (60 entries max) or use a fixed ring buffer. |
| **Unthrottled 60–120Hz HUD & Minimap** | `updateHud()`, `drawMinimap()`, `updateTrainTray()` (`--p` conic-gradient repaint), `renderCardForge()` (`[...R.done].join`), and `renderer.pick()` run every rAF — even while **paused**! | Skip HUD/minimap work when `!running` (flush once on state change); throttle HUD DOM sync & minimap redraw to **15Hz (`66ms`)** while keeping canvas & Direct Command aiming at full refresh rate; dirty-flag Forge badges on research events; only run `renderer.pick()` on pointer move and position `#hover-tag` via `transform: translate3d()`. |
| **Zoom Canvas Allocation Thrash** | Smooth zoom lerps reallocate `2400×1030` `skyCache` and `gradeCache` every single frame (`renderer.mjs:1665, 3303`). | Cache `skyCache` at base unzoomed size and scale on `drawImage`; cache `gradeCache` at fixed `320×180` keyed only on palette colors. |
| **WebGL2 `texSubImage2D` Upload** | Uploads full DPR 2D canvas (up to 33 MB/frame) every frame (`postfx.mjs:179`). | Skip WebGL composite pass when `bloom === 0 && heats === 0 && chroma === 0`, or run PostFX at `<=1.5` effective DPR on high-DPI displays. |
| **Startup 8.84 MB Preload** | `warmUp()` (`renderer.mjs:201`) fetches all 75 maps/forts/props on Title Screen. | Lazy-preload only Title + Next Campaign Battle (~1.2 MB), prefetching act maps on act selection. |
| **Save Validation & Migrations** | Ad-hoc boot patches scattered across `main.mjs:59-108, 1649, 1904`; `validateBackup()` leaves 12 fields unvalidated and omits replays. | Consolidate into one pure, schema-validated `migrateProgress(raw)` used by both boot load and backup restore; include replays in backup JSON; replace native `window.confirm()` with themed in-game confirm modals. |

---

## 8. Prioritized Execution Roadmap

To elevate Ridgefront systematically without regressions, execute in **5 focused phases**:

### Phase A — Emergency Stability, Bugfix & Integrity Patch *(High Impact · Low–Medium Effort)*
*Fixes every crash, soft-lock, input leak, and silent simulation defect.*
- [ ] Auto-generate `sw.js` `CORE_SHELL` (adding `fieldschool.mjs`, `render/text.mjs`, UI chrome) + hash `assets/` in `scripts/build.mjs` + offline `.catch()` fallback.
- [ ] Guard battle hotkeys on `S.paused || S.relicOpen || S.coach`; fix `#coach` & `#modal-replays` `Esc`/`Enter` handling; fix Replay Pause→Restart cursor reset.
- [ ] Fix 1v1 Guest `localTeam()` across `main.mjs` & `renderer.mjs` + route `#train-tray` cancel through `sendOrRun`/`recordCmd`.
- [ ] Fix Phase 6 Forge/Capstone prerequisites (`bodkin`, `fire`, `steel`, `barding` in `data.mjs`) — unblocking Battles 35, 40, Byzantine Rome, and dead `rig.mjs` fire tips.
- [ ] Fix Battle 1 Shelter vs. Raid contradiction (`fieldschool.mjs` / `data.mjs`), Battles 35 & 40 phase schema (`supply`/`msg` → `gold`/`sub`/`storm`), Last Stand 4 tech typos + `'fiery'` mutator + `standWavesFor` Carthage/Khorasan copy, and dead speech `30-foe`.
- [ ] Fix Settings/Keybind/Chronicle bugs (`ShiftLeft` in `RESERVED_KEYS`, Reset Achievements/Progress leaks, Chronicle War Map `launchCampaign` & mobile Back).
- [ ] Fix rendering & audio bugs: skip `stakes` in lighting/PostFX, fix `b.pts` → `b.path` lightning, fix `effTop` sky zoom/shake & `skyCache`/`gradeCache` thrash, flip non-Arab player forts & gate `drawCitadelBanners` & cut `drawRamparts` archway, fix `ballista` corpse, fix `horsearcher` charge & `cleave` heavyStrike, fix `mountVoice()` camel-grunting horses, fix subtitle fetch desync & intro drum collision.

### Phase B — HUD, Dock, Controls, Mobile & Accessibility Overhaul *(Highest Perceived Quality Jump · Medium Effort)*
*Makes the first 60 seconds and every laptop/phone/gamepad session feel AAA.*
- [ ] Reclaim ~95px in `.dock` so all 8 unit card names stay visible on `1280px` & `1366px` laptops; fix `.tool` keycap collisions; add `.cards.more` fade at all widths; fix mobile landscape cost/ETA overlap (`844×390`).
- [ ] De-crowd `.hud-stack` (split objective/water/trap out of center tower); prevent Battle 1 title & speech overlap + darken Arabic subtitle contrast; rename bottom-left `ORDERS` pill to `HONOURS` / `BRIEF`.
- [ ] Fix mobile portrait War Council overlap (`DIFFDORTRAMBINET`), Title mobile footer scrim, Campaign sticky `MARCH OUT` padding + single-row scrollable Act rail, Last Stand illustrated quick-tiles, War Council auto-height, Forge section tabs + canvas-click close, Victory Report structured layout + `.pinned-actions`, and Grand Muster Expedition picker swap.
- [ ] Direct Command responsiveness: remove tap-on-release attack lag, expose `Alt` slow-mo button, document & display Parry/Dodge/Charge gauges, fix touch Direct Command (`S.touch.attack` hold-charge + visible unit name & ability CD), and add full Gamepad menu/modal/Forge navigation + Resolve/Trap bindings.
- [ ] Accessibility & Performance pass: modal focus traps + `inert`, `:focus-visible` on sliders/radios, WCAG AA contrast fixes, 140% `textScale` flex sizing, High-Contrast Colorblind mode + minimap shapes, 15Hz HUD throttle + 1Hz `incomeLog`, and lazy next-battle preloading.

### Phase C — Strategic Balance, Smart AI & Campaign Climax *(Core Replayability · Medium Effort)*
*Turns good battles into unforgettable tactical wars.*
- [ ] Rebalance Waystation (`7.80 → ~3.2 g/s/miner`, Resolve `0.9 → 0.45/s`), tune unit outliers (`mubariz`, `banner` heal cap, `sapper` citadel vs. trench split, `ballista` range `630` + armor-pierce, `horsearcher` range/smooth Parthian, `elephant` panic/friendly-trample), fix `siege` Doctrine Naffat radius & `forcedMarch`/`nightSabotage` Gambits, and balance playable Persia/Nubia/Byzantium/Carthage.
- [ ] Fix Direct Command boss Parry cheese (mass-scaled stun, Dodge-only telegraphed crush slams, agility-scaled Dodge speed) and Naffat keyboard auto-aim.
- [ ] Upgrade `AIController`: Resolve order casting, Tier-2 Capstones, defending/recapturing Coastal Signal Towers, Ridge/Waystation contesting + crest offset, Carthage `flank` & Khorasan `steppe` behaviors, `banner` sniping, `loose` vs. `ballista`, and closing Forge-freeze / miner-snipe / 18s back-turn exploits.
- [ ] Re-tune Acts VII–VIII climax (cut `+117%` player handouts, raise enemy economy to Veteran/Warlord, pace hero relief so Battle 40 *Balkh* is a thrilling 8–10 min finale) and tighten the 16 Trials (fix `challenge-7`, diversify rules).
- [ ] Unlock War Council progressively across Acts I–IV (not after Battle 40!) and upgrade Veteran Retinue (6 slots, benching, no silent eviction, tank/support promotion, optional Ironman perma-death).

### Phase D — Art Cohesion, Combat Juice, Audio & Historical Polish *(Signature Craft · Medium–High Effort)*
*Unifies the whole 40-battle epic under one museum-grade aesthetic and soundscape.*
- [ ] Combat readability & juice: `LANE_DEPTH = 58`, extended rim lighting, squad buff de-cluttering, distinct `mubariz` (team sash + rig), scaled/plumed `cataphract`, team-colored shields/mantlets, custom player banner on `banner`, anatomically smooth Parthian twist, 0.09s pose cross-fade, foot knockback/stun poses, micro-hitstop, arrow wisps & Ifrit/cavalry trails, gear-preserving ragdolls, PostFX before world UI + static gouache paper tooth.
- [ ] Asset cohesion pass: swap vector cairns/beacons for existing `cairn.webp`/`brazier.webp`; paint Signal Tower, Waystation Awning, Timber Trench, and sky-plane Dromon sprites; repaint `fort-carthage.webp` (orthographic `720px`), `ahnaf`/`gregory`/`mahoe` portraits (impasto oil), and new `captain.webp`; fix Gregory's red plume & Ahnaf/Vahan costume inversions; fix `alexandria` harbor props/ground; preserve emblem aspect ratios; blend remaining 40 props; expand `ui/warmap.webp` to `5°E–70°E`; scrub Timurid/Safavid anachronisms on `khorasan`/`isfahan`.
- [ ] Audio & Music elevation: filter convolver IR & rebalance mix; record Qalidurut/Khurrazad/Jabalah voices & diversify reused speakers; add dedicated Phase 6/7 SFX + `veteranFallen` toll + multi-take pools; compose Khorasan & Carthage themes + C-section + boss combat stem + multi-day score shifts; replace garden bees on Jerusalem/Carthage/Damascus and add ocean surf (`amb-coast`) & night ambience (`amb-night`).
- [ ] Historical & Chronicle cleanup: fix Jerusalem `george` & Egypt `theodore`, fix 2 copy-pasted academic source URLs, add missing `BATTLES` & `STAGE_ART` entries, and update Credits for Acts V–VIII.

### Phase E — Meta-Progression, Endless Replayability & Frictionless Multiplayer *(Long-Term Retention · Medium Effort)*
*Makes players stay for 100+ hours and bring friends.*
- [ ] Expand Achievements (`21 → ~38`) and Armoury cosmetics across Acts V–VIII, all 6 factions, Phase 6/7/9 mechanics, Trial milestones, and Full Iron Campaign; fix `farroads` & `forged` checks; polish Armoury previews.
- [ ] Upgrade Daily Challenges (Phase 6 units, environmental features, rotating factions/Doctrines, `warlord` days, fixed `nocav`/`costly`), Grand Muster 6-Empire Expedition, and Last Stand endless wave scaling + Relic rebalance (`boilingOil` AoE fire pots, `gildedPicks` spoils, `cataphracts` scripted pop).
- [ ] Overhaul P2P Multiplayer UX: `CompressionStream` + `#join=` share links + Web Share + 2-tab 3-step wizard + 15s ICE timeout/Cancel + Lineup/Doctrine support + graceful disconnect modal; add interactive Replay scrubber & include replays in Save Backups.
