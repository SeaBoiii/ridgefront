# Three improvement plans, compared, and the combined plan

**13 December 2026 · main at `e523bad`**

Three reviews of the same build:
- **Codex** ([improvement-plan-codex.md](improvement-plan-codex.md)): a player's critique built around one idea, *make the consequences of my orders visible*. Careful with evidence: it separates what it saw from what it inferred, and it treats autoplayer results as probes, not human win rates.
- **Gemini** ([improvement-plan-gemini.md](improvement-plan-gemini.md)): a very broad audit with exact file and line references, about 150 items across bugs, HUD, art, audio, balance, AI, meta-progression, multiplayer and performance.
- **Claude** ([improvement-plan-claude.md](improvement-plan-claude.md)): written by the developer of the last three pull requests. Its thesis is trust: fix the defects, then add checks so whole classes of them can't return. Then legibility, then evidence-led balance.

## How the three differ

| | Codex | Gemini | Claude |
|---|---|---|---|
| **Central idea** | Show the consequences of orders; one exceptional first hour | Elevate everything, everywhere, to "all-time great" | Trust first; then legibility; balance only on evidence |
| **Breadth** | Wide, with a per-battle table for all 40 | Widest: about 150 items | Narrower, ordered |
| **Evidence** | Live play at real speed, measured overlaps, replay checksums, a cold offline test, no-input simulations; careful about limits | Many exact code references and live screenshots; strong on defects; balance from autoplayer DPS arithmetic | Line-by-line checks of the other two, plus own probes (no-input battles, Waystation income) |
| **Balance stance** | Cautious: better information before retuning | Aggressive: retune six units, two gambits, five factions, the AI and the late campaign | Fix clear defects and snowballs; leave unit tuning to playtests |
| **The War Council** | Keep as New Game+, with a gentler first run | Open it in stages from Act I | Keep as New Game+ (the owner's decision) |
| **Art** | An ordered brief: card portraits first, then ownership, spacing, ground, landmarks | Repaint portraits, the Carthage fort, backdrops; paint new set-piece sprites | Small fixes now; repaints need the owner's eye |
| **Distinctive ideas** | A layout owner for messages; a camera cue for the front; the Act I fork; results with one reason; a human playtest script | A content-defect hunt (soft-locked capstones, dead phase keys, Last Stand typos); a colour-blind mode; gamepad menus; P2P invite links | A content check that validates data against code; a message scheduler; the Field School by learned controls |

## Were the reported defects real?

Every defect below was checked against the code at `e523bad` before it went into the combined plan.

| Reported | By | Checked | Note |
|---|---|---|---|
| Offline start hangs: `fieldschool.mjs` and `render/text.mjs` missing from the service worker's shell | Both | **True** | Both files are imported by `main.mjs`/the renderer and absent from `CORE_SHELL`. |
| Battle keys spend gold while paused | Both | **True** | Training, orders, the war horn and the Forge run before the pause check. Queueing while paused was once deliberate; with a menu over the field it isn't safe. |
| Enter on "Read more" starts the battle | Codex | **True** | The briefing handler clicks Begin for Enter, Space and Escape, whatever has focus. |
| Speech never ends if paused during its subtitle tail | Codex | **True** | `resume()` returns early once the clip has finished, leaving its clock frozen. |
| Capstones soft-locked at Sufetula (35) and Balkh (40) | Gemini | **True** | Heavy Iron Bolts and Parthian Drills wait on Bodkin Arrows, which needs Archers; neither battle has Archers. Bodkin already strengthens Horse Archers in the simulation. |
| Byzantine Rome can't use Camel Barding or Iron Stirrups | Gemini | **True** | Barding needs Camel Riders; playable Rome has Cataphracts only. |
| Battle 1 sends a raid "to teach sheltering", but Shelter joins in battle 3 | Gemini | **True** | Introduced by PR #9. |
| Sufetula and Balkh phases use keys nobody reads | Gemini | **True** | `supply` and `msg` instead of `gold` and `sub`; the storm flag is missing. |
| Last Stand escalation names technologies that don't exist; the "fiery" mutator does nothing | Gemini | **True** | `blades`, `fletching`, `steeds`, `pikes`; and no branch for `fiery`. |
| Mardanshah's recorded Elburz line never plays | Gemini | **True** | The Elburz Road never spawns him (and historically he fell at Nahavand). |
| "Show every control" switches itself on for saves past battle 10 | Gemini | **True** | The migration ran for any save whose settings were never stored. Introduced by PR #9. |
| The Chronicle's Back on a phone skips the list | Gemini | **True** | Back now leads to Collection; the step-back check still listened for "title". Introduced by PR #9. |
| A deferred announcement can play in the next battle | Codex | **True** | Its timer only checked that *a* battle was running. Introduced by PR #9. |
| A defeat lists "Victory", says "3 of at most 0", suggests Mangonels anywhere | Codex | **True** | |
| Unit names hidden at 1280–1366 px; price and wait overlap | Both | **True** | PR #9 hid names below 76 px rather than shrink them under 12 px. A short-name design is needed. |
| Train-tray cancel bypasses the command path (replays, multiplayer) | Both | **True** | |
| Wooden stakes lit like fire; lightning never lights the ground | Gemini | **True** | The hazard light loop has no kind check; the light reads `b.pts`, bolts store `b.path`. |
| Waystation pays 7.8 g/s per miner, "11.3×" | Gemini | **Partly** | Measured 7.6 g/s per miner held against 3.1 at home (2.4×), plus a 2.5 g/s trickle. Still about 2.5× the code's own target of 3. |
| Orchard ambience is a recording of bees; Khorasan plays Nubia's music | Gemini | **True** | |
| The late campaign is easier than the middle | Gemini | **Inconclusive** | Autoplayer times. Codex rightly warns the autoplayer is a Veteran-level commander, not a player. Better measured by humans. |
| Battles 6 and 32 win themselves with no input | Codex | See [no-input results](#battles-that-win-themselves) | |

## Where they disagree, and the decision

| Question | Positions | Decision |
|---|---|---|
| **When does the War Council open?** | Gemini: in stages from Act I. Codex and Claude: New Game+. | **New Game+ stays.** The owner chose it on 11 Dec so a first campaign has one choice. Gemini's point that veterans and doctrine are fun is fair; it is answered by the New Game+ run, not by the first one. |
| **Fitting eight unit names on a laptop** | Gemini: smaller names (0.68 rem). Codex: short names, the full name on focus and in the accessible name. | **Short names.** The 12 px floor was a deliberate readability rule. |
| **Slow motion button** | Gemini: always visible. PR #9: in the pause menu. | **Keep it in the pause menu**, and teach `Alt` in How to play. The top bar stays calm. |
| **Unit retuning (Mubariz, Standard-Bearer, Ballista, Horse Archer, Elephant)** | Gemini: retune now from DPS arithmetic. Codex: sample more, include humans. | **Defer.** Fix defects and the Waystation snowball now; tune units after human play. |
| **Widen the lane (`LANE_DEPTH` 46 → 58)** | Gemini | **Defer.** It changes simulation results and every saved replay. |
| **Repaint portraits and backdrops** | Gemini: repaint three portraits, the Carthage fort, two backdrops. Codex: card portraits first. | **One new portrait now** (the Captain, who speaks a quarter of the lines, has none). The rest is a separate art pass with the owner reviewing each painting. |
| **Start on a fresh save** | Codex: open battle 1's card directly. | **Agree.** |
| **Act I fork** | Codex: present Persia and Syria as a choice; teach skipped controls. Gemini: count battles won, not battle numbers. | **Both:** the Field School counts what you've learned and won; skipped controls join one per battle. |

## The combined plan

Ordered by what a player loses if it's wrong. Each pass ends with the tests passing. Items marked *later* are written down with the reason they wait.

### Pass A · Trust
1. **Offline start:**
   - build the shell from the module graph;
   - fold asset changes into the build ID;
   - add a start-up timeout with Retry.
2. **Input:** battle keys are blocked while the pause menu, a relic choice, a guide or the briefing is open. The briefing's keys act on the focused button. Escape closes the replays list.
3. **The speech clock** survives a pause in the subtitle tail.
4. **Leaks:**
   - deferred announcements are cleared between battles;
   - "Show every control" no longer switches on by itself;
   - the phone Chronicle steps back to its list.
5. **Replays and the training tray:**
   - the tray's cancel goes through the command path;
   - the recording ends on the deciding step;
   - Retry after watching a replay starts a fresh battle;
   - playback never grants rewards.
6. **Restore and reset:**
   - a restore checks its writes and keeps the old save on failure;
   - "Reset achievements" no longer re-earns half of them at once;
   - rebinding to Shift works;
   - the Chronicle's "To battle" uses the campaign's own launch, keeping difficulty.
7. **A content check in `npm test`** that validates:
   - Forge prerequisites in every battle and playable side;
   - phase keys;
   - spawn types;
   - trial rules;
   - Last Stand technologies;
   - speech triggers.

### Pass B · Content and simulation defects
1. **The Forge:** Bodkin Arrows also serves Horse Archers (and opens Heavy Iron Bolts where Ballistae fight); Camel Barding also serves Cataphracts.
2. **Battle 1's raid** teaches Defend; Shelter waits for battle 3.
3. **Sufetula and Balkh phases** pay their supplies and show their lines; their storms blow.
4. **Last Stand:** real technology names; the fiery mutator burns; the wave preview knows Carthage and Khorasan.
5. **Mardanshah's Elburz line:** remove it, since he fell at Nahavand.
6. **Rendering:**
   - wooden stakes give no light;
   - lightning lights the ground;
   - a destroyed ballista leaves a ballista;
   - a foreign citadel you play faces the field, without Arab banners;
   - the ramparts upgrade keeps the gate open.
7. **Audio:**
   - horses sound like horses;
   - no bees over besieged cities;
   - Khorasan gets its own mode.
8. **Challenge 7 (Iron Tide)** bans something that exists.

### Pass C · The first hour
1. **A message scheduler** with priorities: danger, objective, speech, guide, tip, announcement. The objective strip is never covered. A title waits for a speech.
2. **The tutorial:**
   - skips lessons already done;
   - "See the front" appears when the first fight starts off screen;
   - "Return to front" appears after looking home.
3. **The Field School:**
   - counts battles won, not the furthest battle number;
   - skipped controls join one per battle with their guide;
   - the Daily opens on ten battles won, wherever they were.
4. **A fresh Start** opens battle 1's briefing directly.
5. **The briefing:**
   - "Show 2 bonus goals" instead of "Read more";
   - Retry skips the opening speech, with a way to hear it again.
6. **Title and hubs:**
   - honest notes that match the destinations;
   - a line that says what the game is;
   - a scrim behind the small links on phones;
   - the tips pill is called **Tips**, not "Orders".
7. **How to play:**
   - keys come from your bindings;
   - battle numbers come from the Field School;
   - Alt slow motion and Shift parry or dodge are explained.
8. **Turning a phone upright mid-battle:** the overlay gets "Back to the menu".
9. **Results:**
   - the verdict, stars and one primary action are pinned;
   - honours read as sentences ("No miners lost", "3 miners lost · goal 0");
   - the losing tip fits the battle's units and objective.

### Pass D · Reading a busy battle
1. **Unit cards:**
   - a short name and the price always;
   - the wait never on the price;
   - the full accessible name;
   - "NEW" goes once you've trained one;
   - an unaffordable card dims its price, not its soldier.
2. **Key badges** sit in their own corner on desktop.
3. **Commanding on a phone:** the soldier's name, the ability name and its cooldown; holding the strike button charges.
4. **The Forge:**
   - the full price stays, with the shortfall beside it;
   - tapping the field closes it;
   - the Mastery guide waits until the Forge is opened.
5. **Last Stand:** the meter reads "Wave 6 · 4 left · next 18 s".

### Pass E · Choices that matter
1. **The Waystation** pays nearer its intended rate.
2. **Vanguard troops** count toward the army limit (with a small allowance).
3. **Battles that win themselves** give the player the finishing role (see results below).
4. **Balkh's reserve** arrives by progress, not a clock the battle never reaches.

### Pass F · Modes and craft
1. **The Daily:** every entrant gets every control.
2. **Multiplayer copy** says "invite code", not "one link"; the guest's HUD reads from the guest's side where the code is plainly wrong.
3. **Achievements** for the expansion acts; fix the far-roads feat.
4. **A painted portrait** for the Caravan Captain, in the house style (Codex).
5. **Ridges and beacons** use the painted cairn and brazier props already in the game.

### Later, and why

| Item | Why it waits |
|---|---|
| Unit retuning (Mubariz, Standard-Bearer, Sapper walls, Ballista, Horse Archer, Elephant), gambits, faction parity | Needs human play, not autoplayer arithmetic. |
| AI that casts Resolve orders, buys capstones, recaptures towers | A larger AI change; should follow the balance pass so difficulty is re-measured together. |
| Repainting expansion portraits, the Carthage fort, Isfahan and Khorasan backdrops | Each painting needs the owner's review. **Done on 21 December** (see below). |
| New voice lines (Qalidurut, Khurrazad, Jabalah) | Recording session; the owner prefers to choose voices. **Done on 21 December**: the owner asked for the casting to be chosen for them. |
| A new score section, boss stems, Khorasan and Carthage themes as full compositions | A music pass, after the mode fix above. **Khorasan and Carthage done on 21 December**; the new section and boss stems still wait. |
| Multiplayer rework (share links, compression, reconnect, shared relics) | Needs two-device testing. |
| Gamepad menus, colour-blind team colours, focus traps everywhere | An accessibility pass of its own. |
| The Act-to-Act map transitions, Balkh finale scene | A narrative and art pass. **Done on 21 December.** |
| Performance (HUD throttling, sky cache, preload) | Needs real-device baselines first. |
| Human playtests | Codex's script is the right one; run it after Passes A–D. |

## Battles that win themselves

The no-input probe ran every campaign battle on Normal, seeds 1–3, with no orders and no purchases, capped at ten minutes. Most battles were lost or stalled, as they should be. Two won:

| Battle | No input, before | Why | After the change |
|---|---|---|---|
| 6 · The Sword Arrives | Won at 1:40 in every seed, faster than active play (autoplayer median 2:30) | The walls falling below 45% brought Khalid early, and his arrival routed the Persians at once: losing ground was the quickest win. | Early relief is Khalid and half the Mobile Guard. It saves the walls, but the line breaks only when the column arrives at 5:30. Idle runs end at about 6:20, with no relief honour. |
| 32 · The Archers of Dongola | Won at 5:00 in 4 of 5 seeds | The early relief (walls below 35%) held the camp for the rest of the five minutes. | The same half-band rule: idle runs now lose (5 of 5), and the autoplayer still wins (5 of 5). |

The campaign sweep (`scripts/balance.mjs campaign 3 900`, autoplayer) gave 115 of 120 wins before and after. Only durations moved:
- The Sword Arrives: 2:30 → 6:14;
- Day of the Elephants: 4:44 → 8:21, since its early relief is now half the band;
- Balkh: a five-to-seven-minute finale, now that its last reserve comes when the walls crack.

## As built (13 December 2026)

Built on the `improvement-round` branch, one commit per pass:

| Pass | Done | Moved to later |
|---|---|---|
| A · Trust | Offline shell from the module graph; asset changes reach players; a start-up failure says so. Keys blocked behind dialogs, which are now inert. The speech clock, the three PR #9 leaks, replays, restore and reset all fixed. The content check is in `npm test`. | Gamepad navigation in menus |
| B · Defects | Every content defect the check found. Last Stand technologies, the fiery mutator and the wave preview. Lighting, the ballista wreck, mirrored foreign citadels, the ramparts gate. Horse voices, ambience, Khorasan's mode. Horse Archers' charged shot. Heavy strikes from cleaving giants. | |
| C · First hour | Floating messages placed below the status column. See the front. A tutorial that skips what's done. The Field School counts victories. Start opens battle 1's briefing. Bonus goals named. Retry skips the speech. Honest title copy. Tips pill. How to play from bindings. An upright phone can leave. Results that read as sentences. | A full message scheduler with coalescing and expiry (the layout rule covers the overlaps found) |
| D · Busy battle | Cards with a name and a price always, the wait apart, full accessible names. Key badges. The phone command card. The Forge's price. Mastery introduced in the Forge. The Last Stand meter. | Card portraits repainted for small sizes (Codex's art brief) |
| E · Choices | Waystation income. Vanguard and the army limit. Early relief. Balkh's reserve. | Barqa's long stalls (the autoplayer's readiness first, as Codex advises) |
| F · Modes and craft | The guest's HUD reads its own side. Achievements for the expansion. The Captain's portrait. Painted beacons and cairns. | Multiplayer links, compression and reconnects; a new music section; new voice lines; repainting the expansion portraits and backdrops |

The browser checks went from 193 to 196 (plus new assertions inside existing ones). The unit and content tests went from 156 to 164.

## Art, sound and story (21 December 2026)

The owner asked for items 5 and 7 of the next-steps list: the art and sound pass, and the story between the acts. Built on the `art-and-story` branch.

| Piece | Done |
|---|---|
| Voices | Jabalah (Arabic) at the Yarmouk, Qalidurut (Greek, his court's written language) at Dongola, and Khurrazad at Hulwan now speak. Abdallah and the Theodore of Egypt have voices of their own, apart from Amr and George. Every voice is a free Fish Audio official voice. |
| Music | Carthage is a Dorian ghaita over a bendir; Khorasan sings in Shur on the surnay over the doira. The road between the acts has its own song, and the road's end brings back the title theme. Damascus no longer plays bees. |
| The road between the acts | As each act opens, the war map travels from the last act to the next, the march is drawn, and the captain tells what was won and where the road goes. Once per act; the act card replays it. |
| The road's end | After the first win at Balkh: the whole road, what the campaign won, the captain's last word, and the Chronicle, the War Council or the menu. |
| Art | The war map now runs from Carthage to Balkh and south to Makuria, with the later battles at their true coordinates (they had been bent to fit the old map). The expansion portraits are in the house style, the Carthage fortress is a flat elevation, and the Isfahan and Khorasan backdrops have lost their later mosques, domes and bridge. The road's end has a closing painting. Vahan and Gregory are dressed in battle as in their portraits. |
