# Campaign content plan

A plan only: nothing here is built yet. Written 7 December 2026, after the bug-fix round on the
`bug-fixes` branch.

## Where the campaign stands

- 19 battles in six acts. Act 1 (The Wells) and Act 4 (The Ifrit) have only two battles each; the
  Persian and Byzantine fronts have five each.
- 10 of the 19 battles are "take the enemy citadel" with no other task (1, 3, 4, 6, 7, 8, 9, 12,
  13, 14). The other nine use six objective kinds: hold, escort, rescue, protect, lure, survive.
- Maps repeat: Red Wadi (sunscar) three times (1, 4, 12), Harrat of Embers (cinder) three times
  (8, 13, 14), and four more maps twice each.
- The story comes in at two points: the briefing before a battle and the epilogue after it.
  Nothing is said during a battle, and nothing carries from one battle to the next except unlocks.
- Replay value comes from honours (stars 2 and 3) and the Grand Muster.

The plan has four phases. Each phase can ship on its own, starting with the cheapest and most
noticeable.

## Phase 1: richer battles from what already exists (no new art)

1. **A twist for most of the plain assaults.** Each one gets a task that fits its history, built
   from the existing objective kinds or small variants of them. Keep two or three as pure
   assaults for contrast.
   - **3 Among the Reeds:** *hold the dry ground*. Hold, on islands of firm ground in the reeds.
     The battle gets a clear goal beyond grinding at the walls.
   - **6 Day of the Elephants:** *blind the elephants*. Bring down N elephants before the citadel
     can be reached. The Elephant Hunter counter already exists.
   - **7 The White Palace:** *bring up the ram*. Escort a battering ram to the gate; the walls
     cannot be breached without it.
   - **12 The Yarmouk:** *six days*. Three phases with a short lull between each, and the relief
     arriving on the last day. The phases would be a new battle feature: timed stages with their
     own enemy waves.
   - **13 Out of the Ash:** *save the wells*. Protect three wells from fire raiders, using the
     protect objective at several points at once.
2. **A difficulty choice per battle: Story, Normal or Hard.** Hard adds a fourth honour (an iron
   medal). Competent players win most battles with their citadel untouched, while new players
   get stuck on a few. The difficulty settings already exist for skirmish.
3. **Battle barks.** Two to four scripted lines per battle from the commanders on the field, at
   moments the game already tracks:
   - the start,
   - the objective done,
   - the relief arriving,
   - the citadel at half health,
   - a champion's duel.

   Shown as a portrait toast. The commander portraits already exist in the Chronicle.
4. **Act cards.**
   - A painted title card when an act opens (the act's map art and a two-line introduction).
   - A short act summary when it closes (stars won, honours missed, the commanders met).

**Effort:** about one session. The balance must be re-measured with
`node scripts/balance.mjs campaign 5` after every change to a battle.

## Phase 2: six new battles to fill the thin acts

Each new battle brings one mechanic the game does not have yet, so each feels new rather than one
more assault.

| Act | Battle | What is new | Map |
| --- | --- | --- | --- |
| 1 The Wells | **The Oasis Raid**: outlaws strike the caravan at night | Night: you can only see near torches and your own soldiers; light braziers to see the field | Red Wadi, at night (a recoloured backdrop) |
| 2 Persian Front | **The Chains** (Dhat al-Salasil): Persian foot soldiers chained together | Chained blocks: slow, never rout, not knocked back; weak to fire, stones and charges into the flank | Euphrates |
| 2 Persian Front | **Walaja**: hold the centre while two hidden columns circle round | Ambush in reverse: hold for a set time, then your own ambushers fall on the enemy's rear | New: open plain |
| 3 Byzantine Front | **Fihl**: the Romans flood the fields | Mud zones that slow cavalry and engines; the map dries out over time | Reed Marshes (fogfen) |
| 4 The Ifrit | **The Desert March**: cross the Samawa by the old wells | A water meter that drains; take and hold wells along the road to refill it; an escort over a long map | New: deep desert |
| 5 Road to Nahavand | **Jerusalem**: invest the city until it opens its gates | A siege with no storming: hold the roads, beat off sallies, keep your losses low; the battle ends in a surrender, not a sack | New: Judean hills with the walled city |

The new mechanics (night, chained blocks, mud, water, reverse ambush) each live in the
simulation. Each needs:

- tests,
- a line in How to play,
- a Chronicle entry where it is historical.

Three new battlefields need Codex art (the open plain, the deep desert, the Judean hills). The
Codex recipe is in the memory notes: a backdrop, props, and a foreground clump for each.

After Phase 2 there are 25 battles, at least four in every act. Plain assaults are 6 of the 25.

**Effort:** about one session per two battles, plus one for the art.

## Phase 3: a campaign that remembers

1. **Veterans.**
   - Soldiers who survive a battle with three or more kills earn a chevron.
   - Up to three named veterans (Swordsman, Archer or Rider) can march with you into the next
     battle as free starting units. One who dies is gone.
   - This gives a reason to protect soldiers without adding a full roster screen. It is shown on
     the battle report and in the briefing.
2. **The war council.** Before each battle, an optional choice of one of two trade-offs, such as:
   - two extra Archers at the start, but the enemy's walls are 10% stronger;
   - a Forge project already done, but less gold at the start.

   Small, readable, and different every act.
3. **Choose the front.** After Act 1, take the Persian or the Byzantine front first. Both must be
   won before Act 4, so the content is the same, but the player makes a choice, and the briefings
   mention which front came first.
4. **The campaign map.** An illustrated map of Arabia, Iraq, Syria and Egypt replaces the list of
   battles.
   - Battles are pins along the routes of the conquests.
   - Each pin shows its stars.
   - The act cards from Phase 1 open from the map.
   - Codex makes the map painting.

**Effort:** two to three sessions. Veterans and the war council touch saving, so the save version
goes up with a migration.

## Phase 4: reasons to come back

1. **Heroic battles.** Each act has a Heroic version of one battle, unlocked after the act. It has
   fixed modifiers (no Forge, double siege, an enemy champion) and its own leaderboard-style best
   time.
2. **Act challenges.** One per act, short and puzzle-like: win with a fixed army; hold with only
   Spearmen; bring every captive home on Hard.
3. **A timeline of the war in the Chronicle.** Every battle won adds its date, place and a line of
   what happened. This builds a history of the conquests as the player goes.

## Things to keep in mind

- Every battle stays "inspired by history, not a record of it". Commanders' faces are never shown.
  Jerusalem is told as a surrender after a siege, which is how it is remembered, not an assault.
- One new mechanic per battle, taught by the briefing and a single tip, never a long tutorial.
- Every change to a battle is measured with the balance tool before and after (wins, stalls,
  median time). The four new mechanics get headless tests like the objectives have.

## Suggested order

Phase 1 first: it improves 5 existing battles and the whole feel of the campaign without new art.
Then Phase 2's two cheapest battles (The Chains, Fihl), which reuse existing maps, to prove out the
new mechanics. Then the rest of Phase 2 and Phase 3 together, since the new battles are where the
veterans and the war council will be felt.
