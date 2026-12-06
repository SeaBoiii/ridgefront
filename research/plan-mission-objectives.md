# Plan: mission objectives, a bigger campaign, readability and challenges

Working plan for the round after PR #2. Tick items as they land so work can resume from here
after an interruption. Branch: `campaign-objectives` (from `main` at 58f80af).

Priorities, in order: **(A)** the cosmetics bug, **(B)** report item 6 (mission objectives) with
new battles, a new faction and new heroes — most of the effort; **(C)** a campaign screen that
scales to many battles; **(D)** some of report item 7 (readability); **(E)** some of report item
9 (seeded challenges). Codex does image generation (`--model gpt-6.1-sol`) and research.

## A. Cosmetics bug — first

- [x] Choosing anything in the Armoury from the title screen throws
      `Cannot read properties of null (reading 'level')`: `pick()` calls `buildCards()`, which
      reads `S.game.level`. The choice saves but the screen never redraws (swatch and preview
      look unchanged). Fix: only rebuild cards when a battle is running; make `buildCards` safe.
- [x] Also check: equipped items that are no longer unlocked (armoury cheat switched off) fall
      back to the defaults; citadel banners honour every palette/emblem/banner combination; the
      Hold banner style; previews update. Add a test for the fallback rule (meta.mjs).

## A2. Reported later (6 Dec)

- [x] Grand Muster button: after clicking it (locked → "denied" shake), it stops joining the
      title menu's rise-in animation and stays put ("persistent") on later visits. Make the
      denied animation not clobber the entrance animation, and replay the entrance correctly.
- [x] Rework the Credits screen: a designed layout (sections with headings and icons: game,
      art, sound, music, type, history sources, code), not a wall of paragraphs; scrollable;
      links; matches the other panels.

## B. Mission objectives (report §3.2) — the main work

### B1. Objective engine (sim, data-driven) — `src/sim/objectives.mjs`
A level may carry `objective: { kind, ... }`; default `destroy` (the stronghold).
- [x] `hold`: control a zone `[x0, x1]` (more of your fighters in it than theirs) for a
      cumulative N seconds. Zone marker drawn on the field (a well, a ford, a breach).
- [x] `escort`: K groups (wagons / columns / rams) travel along the lane from A to B; enemies
      target them; win when M arrive, lose when too many fall. Direction can be homeward
      (withdrawal) or toward the enemy wall (rams that batter the gate on arrival).
- [x] `rescue`: captives held at x under guard; free them by clearing the guards and reaching
      them, then escort them home (M of K must arrive).
- [x] `survive`: hold out until T (exists for drills as `surviveUntil`; fold it in).
- [x] `protect`: keep M of K stationary wagons alive until T, then they roll home.
- [x] `lure`: draw N enemy soldiers past a line (a feigned retreat), which springs an ambush;
      then break their army (kill N) or the stronghold.
- [x] Victory/defeat from the objective; the fortress still matters (losing it = defeat).
- [x] Objective units: `wagon` (camel cart), `column` (retreating group), `captive` (roped
      prisoners), `ram` (roofed battering ram). Non-combat, targetable, enemy AI prefers them
      when an objective is active. Procedural ink drawing in the renderer, like the soldiers.
- [x] HUD progress strip under the clock ("Hold the ford 34/60 s", "Groups across 3/6, need 4").
- [x] Briefing and campaign screen show the objective; result screen reports it.
- [x] Player autoplayer (tests) understands objectives well enough to win them.
- [x] Tests for each objective kind.

### B2. Convert existing battles (report's table)
- [x] 2 The Ridge Road → `hold` the ridge spring for 60 s (teaches the Hold banner).
- [x] 5 The Bridge → `escort` a withdrawal: six groups back across the bridge, save four.
- [x] 10 Khawlah's Charge → `rescue` Dirar and the captives, then cover their return.
- [x] 11 The Winter Pass → `protect` two supply wagons until the pass opens, then home.
- [x] Re-tune each battle's honours for the new objective; keep old saves' stars.

### B3. New content: two new acts (ids 15+, appended so saves keep their keys)
Research first (Codex, live web): Pelusium 640, Babylon Fortress 641, the Nubian campaigns
642/652 and the Baqt, Jalula 637, Nahavand 642; Makurian arms and dress; the commanders.
Depiction rules as before: faceless figures; no Prophet, caliphs, the Prophet's family or the
ten promised Paradise (so not al-Zubayr); no religious symbols on forts or banners; enemy
commanders withdraw rather than die.
- [x] Act V, The Road to Nahavand (ordered by date; the plan first had them the other way):
  - 15 The Trenches of Jalula — `rescue` three captive groups by the Persian earthworks
        (Hashim ibn Utba as relief; Khurrazad withdraws).
  - 16 Nahavand — `lure`: advance until they see you, fall back, draw eight past the marker; the
        ambush springs, Nu'man hands the command to Hudhayfa; break their army. The works cannot
        be stormed (fort floor), so the feigned retreat is the way.
- [x] Act VI, The Nile:
  - 17 The Gate of Egypt (Pelusium) — `hold` the gate road 90 s (Amr as relief).
  - 18 The Walls of Babylon — `escort` three rams to the walls; the garrison asks for terms
        (the walls cannot be broken any other way; George withdraws).
  - 19 The Archers of Dongola — `survive` five minutes against Makuria; the walls never fall;
        the epilogue tells of the Baqt.
- [x] New faction `nubian` (Makurian archers famed as "pupil-smiters"): units, names, colours,
      gear in the rig, an AI plan (massed archer line behind spearmen), fort art.
- [x] New heroes / commanders as units with rig looks: Amr ibn al-As, Nu'man ibn Muqrin
      (Muslim side, never fall); Makurian king Qalidurut and a Persian commander at Nahavand
      (withdraw). Reuse the existing portraits for Amr, Nu'man and Mardanshah; Codex paints
      new faceless portraits for the rest.
- [x] Chronicle/History entries for every new figure and battle, with sources (from research).
- [x] Codex art: backdrops for the Nile Delta, Dongola on the Nile, and the Nahavand valley;
      scenery sprites for each; `fort-nubian.webp`; portraits. Convert to WebP like before.
- [x] Grand Muster unlock and the "Long Road" achievement must not be taken away from players
      who finished the original 14 (use the achievement, not "all battles").

## C. Campaign screen for many battles
- [x] Group by act: an act rail/tabs with each act's art, stars and progress; battles listed
      as compact cards (map thumb, number, name, objective badge, stars); detail panel right.
- [x] Auto-select the next unfinished battle; keyboard navigation; scrolls to the selection.
- [x] Objective badges (Destroy, Hold, Escort, Rescue, Survive, Protect, Lure).

## D. Readability (report §4, rank 7) — some effort
- [x] Status symbols over units: braced, burning, charge-ready, panicking (setting).
- [x] Health bars: only damaged / selected / priority units (already the default; "Always show" setting).
- [x] Commanded-unit outline (the pulsing ring); team foot markers in crowds (setting).
- [x] Screen-shake intensity slider with a cap on accumulated shake (per frame and overall).

## E. Seeded challenges (report §3.3, rank 9) — some effort
- [x] Challenge presets: No cavalry; Small vanguard (12 army places of soldiers); Costly siege; Depleted home veins. A Rules row in Custom battle.
- [x] Daily challenge from the UTC date + ruleset version + seed (map, faction, difficulty,
      preset); show the seed; replay the last 7 days.
- [x] Local records per ruleset; cosmetic-only rewards (Carnelian colours, gold-thread cloth, black coat).

## Wrap-up
- [x] Tests (objectives, conversions, new battles winnable, challenges), build, browser checks. 54 tests pass.
- [x] README (with a new eleven-map sheet), research status, in-game credits for new art.
- [ ] Report to the user; commit only when asked.
