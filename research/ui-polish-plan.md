# UI polish plan for `campaign-expansion`

Written on 10 Dec 2026, after a full UI pass over the `campaign-expansion` branch (Phases 6 to 9, built with Antigravity on top of PR #6).

## Status

**Desktop: done on 10 Dec 2026.** The user's decisions were:
- a separate Doctrine and Gambit for each mode;
- Resolve orders in the dock;
- ship as feature commits, then a PR and a merge.

Built:
- every item for the desktop site in Phases 1 to 7;
- the phone layout of the new War Council screen, which reuses the shared menu frame.

The browser checks now cover the War Council, the Last Stand tabs, the lineup picker, the battle dock, and the "What happened" note staying out of the pinned footer.

**Phones: still to do.** The user asked to do these later:
- **Barrage aiming on touch screens.** The button fires at the enemy front; there is no tap-to-aim yet.
- **The war horn on sideways phones.** The column is compact there, with no key labels. It should be checked against the cards and orders at 844×390, and its buttons brought to the 32 px touch minimum.
- **Overlaps on sideways phones.** The "Day I" pill, the objective strip and announcements against the minimap.
- **A phone pass over the new screens and the five Skirmish tabs:** the War Council, the Last Stand tabs, and the lineup picker's eight slots on a 390 px screen.

Once the phone work is done, add a touch-size check for battle-HUD buttons in `ui-tests/menus.mjs`; it currently covers menus only.

## What was checked

- **Tests:** `npm test` passes all 151 tests, including the 11 menu-structure checks. `npm run test:ui` passes all 126 browser checks. No script errors at any size.
- **Screenshot sweep:** every menu screen and tab, plus a campaign battle (The Yarmouk: day phases, the Forge with capstones, Resolve orders), at four sizes. The sizes were desktop 1440×900, laptop 1280×720, a phone held sideways (844×390) and a phone held upright (390×844).
- **Save used:** a late-game save with all 40 battles won, a full retinue, a custom campaign lineup and every unit unlocked.
- **Code read:** the UI side of the branch: `index.html`, the `main.mjs` menu and HUD code, and the `styles.css` additions.

The tests passing while the problems below still show is itself a finding: the checks don't yet reach the new parts. Phase 7 closes that gap.

## Findings

### Broken

1. **The War Council turns into a large empty box on upright phones.** The lineup chips added to the council bar break the sideways-scrolling strip.
2. **"What happened" covers the battle's briefing on short screens.** This happens on the 720 px laptop and on sideways phones. The epilogue is inserted *inside* the pinned "March out" footer, so it grows over the text above it. On a sideways phone the briefing is completely hidden.
3. **The Resolve buttons are too small to tap.** They are 26 px tall with 0.68 rem text. On sideways phones the "Day I" and "Khalid arrives" announcements overlap the strip.
4. **Veteran name tags pile on top of each other at the gate.** For example, "Abd al-Rahman ibn Awf · Ironclad" over "Qaqa ibn Amr · Marksman".

### Confusing

5. **The War Council is overloaded.** One header strip of tiny 0.7 rem pills holds:
   - Difficulty;
   - Doctrine (5 options);
   - Gambit (5);
   - Lineup;
   - the Retinue;
   - and, with a custom lineup, 11 unit chips across two more rows.

   That's about 150 px of dense controls above the campaign, on every visit.
6. **There are three different lineup pickers, and Last Stand has none.**
   - The Grand Muster uses numbered slots plus a pool.
   - Skirmish uses a chip pool, shown only for Free Tribes and silently hidden for other armies.
   - The campaign uses compact chips inside the council bar.
   - Last Stand quietly uses the Skirmish lineup, with nothing on screen saying so.
7. **Doctrine and Gambit leak between modes without saying so.**
   - The campaign's Doctrine also applies to Skirmish, Last Stand and Grand Muster battles, none of which shows or offers it.
   - Gambit is set in both the War Council and Skirmish's Rules tab, and it's the same saved setting. Changing it in one place changes the other.
8. **Skirmish's tabs are uneven.**
   - Rules holds 18 cards in three sections: rules, 8 battlefield conditions and 5 gambits.
   - Armies holds your 6 armies, the lineup and 6 enemies.
   - A battlefield condition is about the field, so it belongs with the map.
9. **The Resolve orders don't match the rest of the HUD.**
   - Only Rally has a key (H); Barrage and Vanguard have none.
   - Only Rally's tooltip names its key.
   - Barrage aims at the mouse, so on touch screens it can't be aimed.
   - The strip floats over the battlefield under the minimap, instead of sitting with the other orders in the dock.
10. **Last Stand now has 22 battlefields in one long grid.** The besieging-army choice sits below the fold.
11. **The Chronicle's war map crowds 40 pins**, most of them in Iraq. The new region list (Iraq, Syria, Egypt, Iran, Ifriqiya, Khorasan, Makuria) is used for the summary text but can't be selected.

### Polish

12. **The six Forge capstones share one generic star icon**, while every other Forge project has painted art. The six are Damascus Temper, Towering Shields, Counterweight Arm, Heavy Iron Bolts, Parthian Drills and Iron Stirrups.
13. **Unit card names get truncated in the dock now that there are 8 cards**, for example "Standard-Bear…". The Branch shrank the names to 0.66 rem to fit, which hurts legibility.
14. **How to Play and the tips don't explain gambits, lineups or capstones.** Resolve gets one tip. The new battlefield conditions (ridges, earthworks, multi-day battles, fire-ships) are explained only on their Skirmish cards.
15. **The new text is a different voice from the rest of the game.** It uses stat shorthand ("-18% Foe Wall · +12% Foe Gold", "+12% Dmg · +10% Cost"), em dashes, "7 combat slots + Miners", and mixed capitalisation. It needs a pass to match the game's plain style.
16. **Small CSS leftovers.** `.diffs.factions` is defined twice. The new rules are bundled under a "phase 6" heading instead of sitting with the components they style.

## Plan

### Phase 1: fix what's broken (small, do first)

- Move the battle epilogue out of `.detail-foot` so it sits above the pinned footer. On phones, fold it under a "What happened" disclosure.
- Repair the council strip on phones. This becomes moot after Phase 2, but it needs a stop-gap if Phase 2 slips.
- Raise every Resolve control to the touch minimum, and keep the announcement band clear of the Resolve strip.
- Name tags:
  - stack them vertically when two are within reach of each other;
  - or show them only for heroes, enemy commanders and the soldier you command;
  - and keep veterans' names on hover.
- Let unit card names wrap to two lines at a readable size instead of truncating.

### Phase 2: the War Council, rebuilt

- **Replace the strip with a one-line summary**: "Normal · Balanced Banner · No gambit · Battle lineup · Retinue 3/3", plus a **War Council** button.
- **The button opens a sheet with tabs:** Difficulty, Doctrine, Gambit, Lineup and Retinue.
  - It reuses the tab bar from Skirmish and Settings.
  - Each option is a readable card with its description, as in Skirmish.
  - On phones the sheet is full-screen, with "Done" pinned at the bottom.
- **Show the council in each battle's detail** just above "March out" ("You march with: …"), so the choice is seen at the moment it matters.

### Phase 3: one lineup picker, and settings that stay with their mode

- **Build one lineup component** with seven numbered slots, matching the battle's card order and hotkeys, plus a pool.
  - Use it in the Grand Muster, the War Council's Lineup tab, Skirmish and Last Stand.
  - Show "Miners always march" once, plainly.
- **For armies other than Free Tribes**, show the lineup tab disabled with a one-line reason, instead of hiding it.
- **Give each mode its own Doctrine and Gambit**: campaign, Skirmish and Last Stand, each shown and changeable on its own screen. Existing saves carry over by copying the current choice into each mode. *(Needs your decision: see below.)*

### Phase 4: Skirmish and Last Stand tabs

- **Skirmish becomes five tabs:**
  - Battlefield: the map and the battlefield condition;
  - Armies: yours and the enemy;
  - Lineup;
  - Commander: difficulty and Doctrine;
  - Rules: the rules and the Gambit.
- **Last Stand gets the same treatment:**
  - Battlefield: a compact map grid;
  - Besiegers;
  - Lineup;
  - What's coming: the wave list and the star targets.
  - "Hold the line" always shows.

### Phase 5: the battle HUD

- **Move Resolve into the dock**, next to Defend, Hold and Attack, as a war-horn group:
  - a vertical Resolve gauge;
  - three order buttons with icons and cost marks;
  - a glow when each becomes affordable.
- **Give all three orders keys** (for example H, J, K), set in Settings → Keys and shown on the buttons and in How to Play.
- **Let Barrage aim on touch screens:** tap Barrage, then tap the field. A second tap on the button fires it at the front line.
- Check, at the four sizes, that the "Day I" pill, the objective strip, the minimap, the relief-arrival chip and announcements never overlap.

### Phase 6: Chronicle, art and words

- **War map:** make the region list selectable chips that zoom and pan the map to that region. Enlarge the pins' tap area without enlarging the pins.
- **Art:** have Codex paint icons for the six capstones in the Forge's existing icon style, plus three Resolve order icons.
- **How to Play:**
  - add a "War Council" section (difficulty, Doctrine, Gambit, lineup, Retinue);
  - add "Resolve orders";
  - add the four new battlefield conditions.
- **Tips:** add a first-time tip when Resolve first fills to 50.
- **Copy pass** over every new string: plain sentences, consistent numbers ("costs 140 gold less" rather than "-140g"), no em dashes, sentence case.
- **CSS tidy:** merge the duplicate rules, and move the Phase 6–9 styles next to the components they style.

### Phase 7: tests that reach the new parts

- **Extend the late-game test save** with a custom campaign lineup, a gambit and a veteran trait. The browser checks will then see the full War Council, the lineup picker and the Skirmish lineup.
- **Add battle-HUD checks** on desktop, laptop and sideways phone:
  - the topbar, minimap, Resolve, phase pill, objective, announcements and dock don't overlap;
  - unit card names fit;
  - every HUD button is at least 32 px on touch.
- **Add a check that nothing in a pinned footer** (`.panel-foot`, `.detail-foot`) is anything but actions and short status. This would have caught finding 2.
- **Add structure checks** that every HUD order has a key binding and a tooltip naming it, and that every unit in `COMBAT_TYPES` can be placed in a lineup.

## Decisions for you

1. **Doctrine and Gambit:** one choice shared by every mode (shown on each screen), or one per mode? I recommend one per mode: campaign choices stay in the War Council, and Skirmish and Last Stand keep their own.
2. **Resolve orders:** move them into the dock (recommended, matches the other orders), or keep a floating strip and just enlarge it?
3. **Shipping:** `campaign-expansion` is local only, with four commits on top of `main`. When the polish is done, should it be split by feature into a PR and merged as before?

## Order and size

| Phase | Work | Size |
| --- | --- | --- |
| 1 | Broken things | Small |
| 2 | War Council sheet | Medium |
| 3 | One lineup picker; per-mode settings | Medium |
| 4 | Skirmish and Last Stand tabs | Small to medium |
| 5 | Resolve in the dock; HUD overlaps | Medium |
| 6 | Chronicle regions, Codex art, words | Medium |
| 7 | Tests | Small to medium |

Phases 1 and 7 can go first together, so every later change is checked as it lands.
